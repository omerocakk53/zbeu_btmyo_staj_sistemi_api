import { Request } from '../models/Request.js';
import { Application } from '../models/Application.js';
import { AppError } from '../utils/AppError.js';
import { REQUEST_STATUS, APPLICATION_STATUS } from '../utils/constants.js';
import { createNotification } from './notifications.service.js';

export async function listMyRequests(userId) {
  return Request.find({ userId }).sort({ createdAt: -1 });
}

export async function createRequest(userId, payload, files = {}) {
  const app = await Application.findOne({ _id: payload.applicationId, userId });
  if (!app) throw new AppError('Basvuru bulunamadi', 404, 'NOT_FOUND');

  const data = { ...payload, userId };
  if (files.documentFile?.[0]) data.documentFile = files.documentFile[0].filename;
  if (files.salarySlipFile?.[0]) data.salarySlipFile = files.salarySlipFile[0].filename;

  const req = await Request.create(data);

  await createNotification({
    userId: app.advisorId,
    title: `Yeni Ogrenci Talebi: ${req.title}`,
    message: `Bir ogrenci staj talebinde bulundu (${req.title}).`,
    link: '/advisor/requests',
  });

  return req;
}

export async function listRequests() {
  return Request.find()
    .sort({ createdAt: -1 })
    .populate('userId', 'fullName studentNo program')
    .populate({ path: 'applicationId', select: 'companyName status' });
}

export async function reviewRequest(id, { action, responseNote }) {
  const req = await Request.findById(id);
  if (!req) throw new AppError('Talep bulunamadi', 404, 'NOT_FOUND');

  req.status = action === 'approve' ? REQUEST_STATUS.APPROVED : REQUEST_STATUS.REJECTED;
  req.advisorResponse = responseNote;
  req.respondedAt = new Date();

  if (req.status === REQUEST_STATUS.APPROVED) {
    const app = await Application.findById(req.applicationId);
    if (app) {
      if (req.requestType === 'extension' && req.additionalDays) {
        app.workDaysCount = (app.workDaysCount || 30) + req.additionalDays;
        await app.save();
      } else if (req.requestType === 'date_change' && req.newStartDate && req.newEndDate) {
        app.startDate = req.newStartDate;
        app.endDate = req.newEndDate;
        await app.save();
      } else if (req.requestType === 'cancellation') {
        app.status = APPLICATION_STATUS.CANCELLED;
        app.statusNote = 'Ogrencinin talebi dogrultusunda staj iptal edildi.';
        await app.save();
      }
    }
  }

  await req.save();

  await createNotification({
    userId: req.userId,
    title: `Talebiniz ${action === 'approve' ? 'Onaylandi' : 'Reddedildi'}`,
    message: `${req.title} baslikli talebiniz incelendi: ${responseNote}`,
    link: '/student/requests',
  });

  return req;
}
