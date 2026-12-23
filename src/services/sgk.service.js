import { Application } from '../models/Application.js';
import { AppError } from '../utils/AppError.js';
import { APPLICATION_STATUS } from '../utils/constants.js';
import { createNotification } from './notifications.service.js';

export async function listSgkApplications() {
  return Application.find({
    status: { $in: ['approved_advisor', 'sgk_approved', 'ongoing', 'completed_success'] },
  })
    .sort({ createdAt: -1 })
    .populate('userId', 'fullName studentNo tcNo birthDate phone program');
}

export async function processSgk(applicationId, payload, files = {}) {
  const app = await Application.findById(applicationId);
  if (!app) throw new AppError('Basvuru bulunamadi', 404, 'NOT_FOUND');

  app.sgkEntryNo = payload.sgkEntryNo;
  app.sgkEntryDate = payload.sgkEntryDate || null;
  app.sgkStatus = 'completed';
  app.status = payload.startInternship ? APPLICATION_STATUS.ONGOING : APPLICATION_STATUS.SGK_APPROVED;
  app.statusNote = 'Universitemiz tarafindan SGK Ise Giris Bildirgesi onaylanmis ve sisteme islenmistir.';
  if (files.sgkDocumentFile?.[0]) app.sgkDocumentFile = files.sgkDocumentFile[0].filename;

  await app.save();

  await createNotification({
    userId: app.userId,
    title: 'SGK Ise Giris Bildirgeniz Onaylandi!',
    message: `SGK ise giris kaydiniz yapilmistir (SGK Belge No: ${app.sgkEntryNo}). Stajiniza baslayabilirsiniz.`,
    link: '/student/application',
  });

  return app;
}
