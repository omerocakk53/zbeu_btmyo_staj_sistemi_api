import { Router } from 'express';
import { authenticate } from '../middlewares/auth.js';
import { requireRole } from '../middlewares/requireRole.js';
import { validate } from '../middlewares/validate.js';
import { logIdSchema, appIdParamSchema, updateLogSchema } from '../validators/diary.schema.js';
import * as diariesController from '../controllers/diaries.controller.js';

const router = Router();
router.use(authenticate);

router.get('/my', requireRole('student'), diariesController.getMyDiary);
router.get('/pending', requireRole('advisor', 'admin'), diariesController.listPendingDiaries);
router.get('/application/:applicationId', requireRole('student', 'advisor', 'admin'), validate(appIdParamSchema), diariesController.getDiaryByApplication);
router.patch('/:id', requireRole('student'), validate(updateLogSchema), diariesController.updateLog);
router.post('/application/:applicationId/submit', requireRole('student'), validate(appIdParamSchema), diariesController.submitDiary);

export default router;
