import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../middlewares/auth.js';
import { requireRole } from '../middlewares/requireRole.js';
import { validate } from '../middlewares/validate.js';
import { createUploader } from '../config/upload.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ok, created } from '../utils/response.js';
import { Application } from '../models/Application.js';
import { Request } from '../models/Request.js';
import { AppError } from '../utils/AppError.js';
import { createNotification } from '../services/notifications.service.js';

const router = Router();
router.use(authenticate, requireRole('student'));

const upload = createUploader('requests', [
  { name: 'documentFile', maxCount: 1 },
  { name: 'salarySlipFile', maxCount: 1 },
]);

const schema = {
  body: z.object({
    salaryPaid: z.coerce.number().optional(),
    bankName: z.string().optional(),
    iban: z.string().optional(),
    reason: z.string().optional().default('3308 Sayili Kanun geregi Issizlik Fonu Katkisi Bilgi Formu ve Maas Dekontu beyani.'),
  }),
};

router.get('/me', asyncHandler(async (req, res) => {
  const app = await Application.findOne({ userId: req.user.id }).sort({ createdAt: -1 });
  if (!app) throw new AppError('Aktif staj basvurusu bulunamadi', 404, 'NOT_FOUND');
  const existing = await Request.findOne({ applicationId: app._id, requestType: 'unemployment_fund' }).sort({ createdAt: -1 });
  return ok(res, { application: app, existingRequest: existing });
}));

router.post('/', upload, validate(schema), asyncHandler(async (req, res) => {
  const app = await Application.findOne({ userId: req.user.id }).sort({ createdAt: -1 });
  if (!app) throw new AppError('Aktif staj basvurusu bulunamadi', 404, 'NOT_FOUND');

  const data = {
    applicationId: app._id,
    userId: req.user.id,
    requestType: 'unemployment_fund',
    title: 'Issizlik Fonu Katkisi ve Dekont Bildirimi',
    reason: req.body.reason,
    salaryPaid: req.body.salaryPaid,
    bankName: req.body.bankName,
    iban: (req.body.iban || '').replace(/\s/g, ''),
    status: 'pending',
  };
  if (req.files?.documentFile?.[0]) data.documentFile = req.files.documentFile[0].filename;
  if (req.files?.salarySlipFile?.[0]) data.salarySlipFile = req.files.salarySlipFile[0].filename;

  const reqDoc = await Request.create(data);
  await createNotification({ userId: app.advisorId, title: 'Issizlik Fonu Formu Gonderildi', message: 'Bir ogrenci issizlik fonu formu ve/veya dekont yukledi.', link: '/advisor/requests' });
  return created(res, reqDoc);
}));

export default router;
