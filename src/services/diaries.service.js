import { DailyLog } from '../models/DailyLog.js';
import { Application } from '../models/Application.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { createNotification } from './notifications.service.js';

async function ensureLogs(applicationId) {
  const count = await DailyLog.countDocuments({ applicationId });
  if (count === 0) {
    const logs = Array.from({ length: 30 }, (_, i) => ({
      applicationId, dayNumber: i + 1, logDate: '', department: '', workSummary: '', learnings: '',
    }));
    await DailyLog.insertMany(logs);
  }
}

async function getOwnedApplication(applicationId, userId) {
  const app = await Application.findOne({ _id: applicationId, userId });
  if (!app) throw new AppError('Basvuru bulunamadi', 404, 'NOT_FOUND');
  return app;
}

async function assertAdvisorCanAccessStudent(requester, studentId) {
  if (!requester || requester.role !== 'advisor') return;
  const advisor = await User.findById(requester.id).select('programCode');
  if (!advisor?.programCode) return; // geri uyumluluk
  const student = await User.findById(studentId).select('programCode');
  if (!student?.programCode || student.programCode !== advisor.programCode) {
    throw new AppError('Bu ogrenciye ait deftere erisim yetkiniz yok', 403, 'FORBIDDEN');
  }
}

export async function getMyDiary(userId) {
  const app = await Application.findOne({
    userId,
    status: { $in: ['ongoing', 'approved_sgk', 'sgk_approved', 'diary_submitted', 'completed_success', 'submitted', 'approved_advisor'] },
  }).sort({ createdAt: -1 }) || await Application.findOne({ userId }).sort({ createdAt: -1 });

  if (!app) throw new AppError('Staj basvurusu bulunamadi', 404, 'NOT_FOUND');
  await ensureLogs(app._id);
  const logs = await DailyLog.find({ applicationId: app._id }).sort({ dayNumber: 1 });
  const completedCount = logs.filter((l) => (l.workSummary || '').trim().length > 10).length;
  return { application: app, logs, completedCount };
}

export async function getDiaryByApplication(applicationId, requester) {
  const app = await Application.findById(applicationId).populate('userId', 'fullName studentNo program programCode');
  if (!app) throw new AppError('Basvuru bulunamadi', 404, 'NOT_FOUND');

  const isOwner = app.userId?._id?.toString() === requester.id;
  const isAdmin = requester.role === 'admin';
  if (requester.role === 'advisor') {
    await assertAdvisorCanAccessStudent(requester, app.userId?._id || app.userId);
  }
  if (!isOwner && !isAdmin && requester.role !== 'advisor') {
    throw new AppError('Erisim yetkiniz yok', 403, 'FORBIDDEN');
  }

  await ensureLogs(app._id);
  const logs = await DailyLog.find({ applicationId: app._id }).sort({ dayNumber: 1 });
  return { application: app, logs };
}

export async function updateLog(logId, userId, payload) {
  const log = await DailyLog.findById(logId);
  if (!log) throw new AppError('Defter kaydi bulunamadi', 404, 'NOT_FOUND');
  await getOwnedApplication(log.applicationId, userId); // ownership check

  Object.assign(log, payload);
  await log.save();
  return log;
}

export async function submitDiary() {
  // Yeni akis: ogrenci defteri dijital taslak olarak doldurur, yazdirir, islak imzalar,
  // taranmis imzali PDF'i yukler. "Sisteme gonder" adimi kaldirildi.
  throw new AppError(
    'Staj defteri artik sistemden gonderilmiyor. Defteri dijital doldurun, ciktisini alip islak imzalattiktan sonra imzali PDF olarak yukleyin.',
    400,
    'DIARY_SUBMIT_DISABLED'
  );
}

export async function listPendingDiaries(requester) {
  const filter = { status: { $in: ['ongoing', 'diary_submitted', 'completed_success', 'completed_fail'] } };

  let apps = await Application.find(filter)
    .sort({ updatedAt: -1 })
    .populate('userId', 'fullName studentNo program programCode');

  if (requester?.role === 'advisor') {
    const advisor = await User.findById(requester.id).select('programCode');
    if (advisor?.programCode) {
      apps = apps.filter((a) => a.userId?.programCode === advisor.programCode);
    }
  }

  // filledDaysCount ekle
  const results = [];
  for (const app of apps) {
    const filledDaysCount = await DailyLog.countDocuments({
      applicationId: app._id,
      workSummary: { $nin: ['', null] },
    });
    results.push({ ...app.toObject(), filledDaysCount });
  }
  return results;
}
