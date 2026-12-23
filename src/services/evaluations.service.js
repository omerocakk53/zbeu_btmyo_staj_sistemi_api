import { Evaluation } from '../models/Evaluation.js';
import { Application } from '../models/Application.js';
import { AppError } from '../utils/AppError.js';
import { APPLICATION_STATUS } from '../utils/constants.js';
import { createNotification } from './notifications.service.js';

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
  const app = await Application.findById(applicationId);
  if (!app) throw new AppError('Basvuru bulunamadi', 404, 'NOT_FOUND');
  const isOwner = app.userId.toString() === requester.id;
  const isStaff = ['advisor', 'admin'].includes(requester.role);
  if (!isOwner && !isStaff) throw new AppError('Erisim yetkiniz yok', 403, 'FORBIDDEN');
  return Evaluation.findOne({ applicationId }).populate('advisorId', 'fullName');
}

export async function upsertEvaluation(applicationId, advisorId, payload) {
  const app = await Application.findById(applicationId);
  if (!app) throw new AppError('Basvuru bulunamadi', 404, 'NOT_FOUND');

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
