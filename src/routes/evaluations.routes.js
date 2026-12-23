import { Router } from 'express';
import { authenticate } from '../middlewares/auth.js';
import { requireRole } from '../middlewares/requireRole.js';
import { validate } from '../middlewares/validate.js';
import { evaluationAppParam, upsertEvaluationSchema } from '../validators/evaluation.schema.js';
import * as evaluationsController from '../controllers/evaluations.controller.js';

const router = Router();
router.use(authenticate);

router.get('/application/:applicationId', requireRole('student', 'advisor', 'admin'), validate(evaluationAppParam), evaluationsController.getByApplication);
router.post('/application/:applicationId', requireRole('advisor'), validate(upsertEvaluationSchema), evaluationsController.upsertEvaluation);

export default router;
