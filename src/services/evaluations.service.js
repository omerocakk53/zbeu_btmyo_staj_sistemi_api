import { Evaluation } from '../models/Evaluation.js';
import { Application } from '../models/Application.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { APPLICATION_STATUS } from '../utils/constants.js';
import { createNotification } from './notifications.service.js';

async function assertAdvisorCanAccessStudent(requester, studentId) {
  if (!requester || requester.role !== 'advisor') return;
  const advisor = await User.findById(requester.id).select('programCode');
  if (!advisor?.programCode) return; // geri uyumluluk
  const student = await User.findById(studentId).select('programCode');
  if (!student?.programCode || student.programCode !== advisor.programCode) {
    throw new AppError('Bu ogrenciye ait kayda erisim yetkiniz yok', 403, 'FORBIDDEN');
  }
}

function calcTotal(payload) {
  const keys = [
    'gradeInterest','gradeAttendance','gradeLearning','gradeResponsibility','gradeEfficiency',
    'gradeDiscipline','gradeTimeMgmt','gradeProblemSolving','gradeCommunication','gradeRules',
    'gradeTeamwork','gradeImprovement','gradeIdeas'
  ];
  const sum = keys.reduce((acc, k) => acc + Number(payload[k] ?? 0), 0);
  return Math.round((sum / keys.length) * 10) / 10;
}

export async function getByApplication(applicationId, requester) {
  const app = await Application.findById(applicationId).populate('userId', 'programCode');
  if (!app) throw new AppError('Basvuru bulunamadi', 404, 'NOT_FOUND');
  const isOwner = app.userId?._id?.toString() === requester.id;
  const isAdmin = requester.role === 'admin';
  if (requester.role === 'advisor') {
    await assertAdvisorCanAccessStudent(requester, app.userId?._id || app.userId);
  }
  if (!isOwner && !isAdmin && requester.role !== 'advisor') {
    // student only if owner (already checked)
    throw new AppError('Erisim yetkiniz yok', 403, 'FORBIDDEN');
  }
  if (requester.role === 'student' && !isOwner) {
    throw new AppError('Erisim yetkiniz yok', 403, 'FORBIDDEN');
  }
  return Evaluation.findOne({ applicationId }).populate('advisorId', 'fullName');
}

export async function upsertEvaluation(applicationId, requester, payload) {
  const app = await Application.findById(applicationId);
  if (!app) throw new AppError('Basvuru bulunamadi', 404, 'NOT_FOUND');

  await assertAdvisorCanAccessStudent(requester, app.userId);

  const advisorId = requester.id;
  const totalGrade = calcTotal(payload);
  const data = { ...payload, applicationId, advisorId, totalGrade };

  const evaluation = await Evaluation.findOneAndUpdate(
    { applicationId },
    data,
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );

  const newStatus = payload.commissionDecision === 'success'
    ? APPLICATION_STATUS.COMPLETED_SUCCESS
    : (payload.commissionDecision === 'fail' ? APPLICATION_STATUS.COMPLETED_FAIL : APPLICATION_STATUS.REVISION_REQUESTED);

  app.status = newStatus;
  app.statusNote = `Staj Komisyonu degerlendirmesi tamamlandi. Sonuc: ${payload.commissionDecision.toUpperCase()} - Not: ${totalGrade}`;
  await app.save();

  await createNotification({
    userId: app.userId,
    title: 'Staj Degerlendirmeniz Tamamlandi!',
    message: `Stajiniz komisyon tarafindan degerlendirildi. Notunuz: ${totalGrade}/100. Sonuc: ${payload.commissionDecision === 'success' ? 'BASARILI' : 'DUZELTME / BASARISIZ'}.`,
    link: '/student/application',
  });

  return evaluation;
}
