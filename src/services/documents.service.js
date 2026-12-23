import { Application } from '../models/Application.js';
import { DailyLog } from '../models/DailyLog.js';
import { Evaluation } from '../models/Evaluation.js';
import { Request } from '../models/Request.js';
import { AppError } from '../utils/AppError.js';

async function getAppOrThrow(id, requester) {
  const app = await Application.findById(id)
    .populate('userId')
    .populate('advisorId', 'fullName email program')
    .populate('periodId', 'title academicYear startDate endDate deadline');
  if (!app) throw new AppError('Basvuru bulunamadi', 404, 'NOT_FOUND');
  const isOwner = app.userId?._id?.toString() === requester.id;
  const isStaff = ['advisor', 'admin'].includes(requester.role);
  if (!isOwner && !isStaff) throw new AppError('Erisim yetkiniz yok', 403, 'FORBIDDEN');
  return app;
}

export async function getContractData(id, requester) {
  return getAppOrThrow(id, requester);
}

export async function getOfficialLetterData(id, requester) {
  return getAppOrThrow(id, requester);
}

export async function getDiaryData(id, requester) {
  const app = await getAppOrThrow(id, requester);
  const logs = await DailyLog.find({ applicationId: id }).sort({ dayNumber: 1 });
  const evaluation = await Evaluation.findOne({ applicationId: id });
  return { application: app, logs, evaluation };
}

export async function getUnemploymentData(id, requester) {
  const app = await getAppOrThrow(id, requester);
  const fundRequest = await Request.findOne({ applicationId: id, requestType: 'unemployment_fund' }).sort({ createdAt: -1 });
  return { application: app, fundRequest };
}
