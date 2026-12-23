import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../middlewares/auth.js';
import { requireRole } from '../middlewares/requireRole.js';
import { validate } from '../middlewares/validate.js';
import * as documentsController from '../controllers/documents.controller.js';

const router = Router();
router.use(authenticate);
const p = { params: z.object({ applicationId: z.string().min(1) }) };

router.get('/contract/:applicationId', requireRole('student','advisor','admin'), validate(p), documentsController.getContractData);
router.get('/official-letter/:applicationId', requireRole('student','advisor','admin'), validate(p), documentsController.getOfficialLetterData);
router.get('/diary/:applicationId', requireRole('student','advisor','admin'), validate(p), documentsController.getDiaryData);
router.get('/unemployment/:applicationId', requireRole('student','advisor','admin'), validate(p), documentsController.getUnemploymentData);

export default router;
