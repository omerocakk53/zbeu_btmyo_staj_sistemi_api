import { Application } from '../models/Application.js';
import { DailyLog } from '../models/DailyLog.js';
import { InternshipPeriod } from '../models/InternshipPeriod.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { APPLICATION_STATUS } from '../utils/constants.js';
import { createNotification } from './notifications.service.js';

const FINAL_STATUSES = ['completed_success', 'completed_fail', 'cancelled', 'rejected'];

async function ensureAdvisor(advisorId, studentProgramCode) {
  if (advisorId) {
    const advisor = await User.findOne({ _id: advisorId, role: 'advisor' });
    if (!advisor) throw new AppError('Danisman bulunamadi', 400, 'INVALID_ADVISOR');
    if (studentProgramCode && advisor.programCode && advisor.programCode !== studentProgramCode) {
      throw new AppError('Danisman bolum kodu ogrenci ile eslesmiyor', 400, 'INVALID_ADVISOR');
    }
    return advisor._id;
  }
  const filter = { role: 'advisor' };
  if (studentProgramCode) filter.programCode = studentProgramCode;
  const matched = await User.findOne(filter).sort({ createdAt: 1 });
  if (matched) return matched._id;
  const first = await User.findOne({ role: 'advisor' }).sort({ createdAt: 1 });
  return first?._id;
}

async function ensurePeriod(periodId) {
  if (periodId) {
    const p = await InternshipPeriod.findById(periodId);
    if (!p) throw new AppError('Donem bulunamadi', 400, 'INVALID_PERIOD');
    return p._id;
  }
  const active = await InternshipPeriod.findOne({ isActive: true }).sort({ createdAt: -1 });
  if (!active) throw new AppError('Aktif staj donemi bulunamadi', 400, 'NO_ACTIVE_PERIOD');
  return active._id;
}

function mapFiles(files = {}) {
  const out = {};
  if (files.contractFile?.[0]) out.contractFile = files.contractFile[0].filename;
  if (files.spasFile?.[0]) out.spasFile = files.spasFile[0].filename;
  if (files.isgFile?.[0]) out.isgFile = files.isgFile[0].filename;
  return out;
}

export async function getMyApplication(userId) {
  const app = await Application.findOne({ userId })
    .sort({ createdAt: -1 })
    .populate('periodId', 'title academicYear startDate endDate deadline')
    .populate('advisorId', 'fullName email');
  return app;
}

export async function createOrUpdateApplication(userId, payload, files) {
  const existing = await Application.findOne({ userId, status: { $nin: FINAL_STATUSES } }).sort({ createdAt: -1 });
  const student = await User.findById(userId).select('programCode');
  const advisorId = await ensureAdvisor(payload.advisorId, student?.programCode);
  const periodId = await ensurePeriod(payload.periodId);
  const fileData = mapFiles(files);

  if (existing) {
    Object.assign(existing, payload, fileData, {
      advisorId,
      periodId,
      status: APPLICATION_STATUS.SUBMITTED,
      statusNote: 'Basvuru guncellendi ve danisman onayina gonderildi.',
      rejectionReason: null,
      worksSaturday: Boolean(payload.worksSaturday || payload.daysPerWeek === 6),
    });
    await existing.save();

    await createNotification({
      userId: existing.advisorId,
      title: 'Staj Basvurusu Guncellendi',
      message: 'Bir ogrenci staj basvurusunu guncelledi ve onayiniza sundu.',
      link: `/advisor/application/${existing._id}`,
    });

    return { application: existing, created: false };
  }

  const application = await Application.create({
    ...payload,
    ...fileData,
    userId,
    advisorId,
    periodId,
    status: APPLICATION_STATUS.SUBMITTED,
    worksSaturday: Boolean(payload.worksSaturday || payload.daysPerWeek === 6),
  });

  // 30 gunluk bos defter olustur
  const logs = Array.from({ length: 30 }, (_, i) => ({
    applicationId: application._id,
    dayNumber: i + 1,
    logDate: '',
    department: '',
    workSummary: '',
    learnings: '',
  }));
  await DailyLog.insertMany(logs);

  await createNotification({
    userId: application.advisorId,
    title: 'Yeni Staj Basvurusu Geldi',
    message: 'Yeni bir staj basvurusu onayiniza sunuldu.',
    link: `/advisor/application/${application._id}`,
  });

  return { application, created: true };
}

export async function uploadApplicationFiles(userId, applicationId, files) {
  const app = await Application.findOne({ _id: applicationId, userId });
  if (!app) throw new AppError('Basvuru bulunamadi', 404, 'NOT_FOUND');

  const fileData = mapFiles(files);
  if (Object.keys(fileData).length === 0) {
    throw new AppError('Gecerli bir dosya yukleyiniz', 400, 'NO_FILE');
  }

  Object.assign(app, fileData);

  if (app.status === APPLICATION_STATUS.REVISION_REQUESTED) {
    app.status = APPLICATION_STATUS.SUBMITTED;
    app.statusNote = 'Ogrenci eksik evraklari tamamlayip tekrar gonderdi.';
    await createNotification({
      userId: app.advisorId,
      title: 'Eksik Evrak Tamamlandi',
      message: 'Ogrenci duzeltilen staj belgelerini yukledi.',
      link: `/advisor/application/${app._id}`,
    });
  }

  await app.save();
  return app;
}

export async function listApplications({ status, q }, requester) {
  const filter = {};
  if (status && status !== 'all') filter.status = status;

  let apps = await Application.find(filter)
    .sort({ createdAt: -1 })
    .populate('userId', 'fullName studentNo program programCode tcNo phone email')
    .populate('advisorId', 'fullName');

  // Danisman sadece kendi bolum koduna (BVA/AYG/OGP) ait ogrencileri gorur
  if (requester?.role === 'advisor') {
    const advisor = await User.findById(requester.id).select('programCode');
    if (advisor?.programCode) {
      apps = apps.filter((a) => a.userId?.programCode === advisor.programCode);
    }
  }

  if (q) {
    const qq = q.toLowerCase();
    apps = apps.filter((a) => {
      const u = a.userId || {};
      return [u.fullName, u.studentNo, u.tcNo, a.companyName]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(qq));
    });
  }
  return apps;
}

export async function getApplicationById(id, requester) {
  const app = await Application.findById(id)
    .populate('userId', 'fullName studentNo tcNo email phone program programCode classYear address city district birthDate birthPlace')
    .populate('advisorId', 'fullName email program programCode')
    .populate('periodId', 'title academicYear startDate endDate deadline');
  if (!app) throw new AppError('Basvuru bulunamadi', 404, 'NOT_FOUND');

  const isOwner = app.userId?._id?.toString() === requester.id;
  const isAdmin = requester.role === 'admin';
  let isAdvisorAllowed = false;
  if (requester.role === 'advisor') {
    const advisor = await User.findById(requester.id).select('programCode');
    isAdvisorAllowed = !advisor?.programCode || advisor.programCode === app.userId?.programCode;
  }
  if (!isOwner && !isAdmin && !isAdvisorAllowed) throw new AppError('Bu basvuruya erisim yetkiniz yok', 403, 'FORBIDDEN');
  return app;
}

export async function reviewApplication(id, { action, note }, requester) {
  const app = await Application.findById(id).populate('userId', 'programCode');
  if (!app) throw new AppError('Basvuru bulunamadi', 404, 'NOT_FOUND');

  if (requester?.role === 'advisor') {
    const advisor = await User.findById(requester.id).select('programCode');
    if (advisor?.programCode && app.userId?.programCode && advisor.programCode !== app.userId.programCode) {
      throw new AppError('Bu basvuruyu yonetme yetkiniz yok (bolum kodu uyusmuyor)', 403, 'FORBIDDEN');
    }
  }

  if (action === 'approve') {
    app.status = APPLICATION_STATUS.APPROVED_ADVISOR;
    app.statusNote = 'Bolum Staj Danismani tarafindan onaylandi. SGK Islemleri icin Mudurluge iletildi.';
    await createNotification({
      userId: app.userId,
      title: 'Staj Basvurunuz Danisman Tarafindan Onaylandi!',
      message: 'Basvurunuz onaylandi. Simdi Mudurluk SGK ise giris bildirgesini hazirlayacaktir.',
      link: '/student/application',
    });
  } else if (action === 'return') {
    app.status = APPLICATION_STATUS.REVISION_REQUESTED;
    app.statusNote = note || 'Belgelerinizde eksiklikler tespit edilmistir. Lutfen duzeltip tekrar yukleyiniz.';
    await createNotification({
      userId: app.userId,
      title: 'Staj Basvurunuz Iade Edildi (Duzeltme Gerekli)',
      message: `Danismaniniz basvurunuzu iade etti: ${app.statusNote}`,
      link: '/student/application',
    });
  } else if (action === 'reject') {
    app.status = APPLICATION_STATUS.REJECTED;
    app.rejectionReason = note || 'Staj yeri veya kosullari yuksekokulumuz staj yonergesine uygun bulunmamistir.';
    app.statusNote = 'Staj basvurusu uygun bulunmayarak reddedilmistir.';
    await createNotification({
      userId: app.userId,
      title: 'Staj Basvurunuz Reddedildi',
      message: `Gerekce: ${app.rejectionReason}`,
      link: '/student/application',
    });
  }

  await app.save();
  return app;
}


export async function getDashboardStats(requester) {
  const studentFilter = { role: 'student' };
  let appFilter = {};

  if (requester?.role === 'advisor') {
    const advisor = await User.findById(requester.id).select('programCode');
    if (advisor?.programCode) {
      studentFilter.programCode = advisor.programCode;
      const ids = await User.find({ role: 'student', programCode: advisor.programCode }).distinct('_id');
      appFilter = { userId: { $in: ids } };
    }
  }

  const totalStudents = await User.countDocuments(studentFilter);
  const totalApplications = await Application.countDocuments(appFilter);
  const sgkPendingCount = await Application.countDocuments({ ...appFilter, status: 'approved_advisor' });
  const ongoingCount = await Application.countDocuments({ ...appFilter, status: 'ongoing' });
  const completedCount = await Application.countDocuments({ ...appFilter, status: 'completed_success' });
  const pendingAppsCount = await Application.countDocuments({ ...appFilter, status: 'submitted' });
  const pendingDiariesCount = await Application.countDocuments({ ...appFilter, status: 'diary_submitted' });
  const byStatus = await Application.aggregate([{ $match: appFilter }, { $group: { _id: '$status', count: { $sum: 1 } } }]);
  return { totalStudents, totalApplications, sgkPendingCount, ongoingCount, completedCount, pendingAppsCount, pendingDiariesCount, byStatus };
}

export async function exportApplicationsCsv() {
  const apps = await Application.find().sort({ createdAt: -1 }).populate('userId', 'studentNo tcNo fullName program');
  const header = ['Ogrenci No','TC Kimlik No','Ad Soyad','Bolum / Program','Staj Yeri (Firma)','Staj Departmani','Baslangic Tarihi','Bitis Tarihi','Is Gunu Sayisi','Haftalik Gun','Staj Durumu','SGK Belge No','SGK Giris Tarihi'];
  const rows = apps.map((a) => [
    a.userId?.studentNo || '', a.userId?.tcNo || '', a.userId?.fullName || '', a.userId?.program || '',
    a.companyName || '', a.internshipDepartment || '', a.startDate || '', a.endDate || '',
    a.workDaysCount ?? '', a.daysPerWeek ?? '', a.status || '', a.sgkEntryNo || '-', a.sgkEntryDate || '-'
  ]);
  const escape = (v) => `"${String(v ?? '').replace(/"/g,'""')}"`;
  return [header, ...rows].map((r) => r.map(escape).join(';')).join('\n');
}
