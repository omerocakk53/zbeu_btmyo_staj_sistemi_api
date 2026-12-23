import { DailyLog } from '../models/DailyLog.js';
import { Application } from '../models/Application.js';
import { AppError } from '../utils/AppError.js';
import { APPLICATION_STATUS } from '../utils/constants.js';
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
  const app = await Application.findById(applicationId).populate('userId', 'fullName studentNo program');
  if (!app) throw new AppError('Basvuru bulunamadi', 404, 'NOT_FOUND');

  const isOwner = app.userId?._id?.toString() === requester.id;
  const isStaff = ['advisor', 'admin'].includes(requester.role);
  if (!isOwner && !isStaff) throw new AppError('Erisim yetkiniz yok', 403, 'FORBIDDEN');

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

export async function submitDiary(applicationId, userId) {
  const app = await getOwnedApplication(applicationId, userId);

  app.status = APPLICATION_STATUS.DIARY_SUBMITTED;
  app.statusNote = 'Staj tamamlandi ve staj defteri danisman incelemesine teslim edildi.';
  await app.save();

  await createNotification({
    userId: app.advisorId,
    title: 'Staj Defteri Teslim Edildi',
    message: 'Bir ogrenci 30 gunluk staj defterini teslim etti. Degerlendirme yapabilirsiniz.',
    link: `/advisor/evaluate/${app._id}`,
  });

  return app;
}

export async function listPendingDiaries() {
  const apps = await Application.find({
    status: { $in: ['ongoing', 'diary_submitted', 'completed_success', 'completed_fail'] },
  })
    .sort({ updatedAt: -1 })
    .populate('userId', 'fullName studentNo program');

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
