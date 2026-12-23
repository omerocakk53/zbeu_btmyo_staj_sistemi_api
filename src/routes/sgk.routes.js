import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../middlewares/auth.js';
import { requireRole } from '../middlewares/requireRole.js';
import { validate } from '../middlewares/validate.js';
import { createUploader } from '../config/upload.js';
import * as sgkController from '../controllers/sgk.controller.js';

const router = Router();
router.use(authenticate, requireRole('admin'));

const upload = createUploader('sgk', [{ name: 'sgkDocumentFile', maxCount: 1 }]);
const processSchema = {
  params: z.object({ id: z.string().min(1) }),
  body: z.object({
    sgkEntryNo: z.string().min(1, 'SGK belge no zorunlu'),
    sgkEntryDate: z.string().optional(),
    startInternship: z.preprocess((v) => v === 'true' || v === '1' || v === true, z.boolean()).optional().default(false),
  }),
};

router.get('/applications', sgkController.listSgkApplications);
router.post('/applications/:id/process', upload, validate(processSchema), sgkController.processSgk);

export default router;
