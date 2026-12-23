import { Router } from 'express';
import { authenticate } from '../middlewares/auth.js';
import { requireRole } from '../middlewares/requireRole.js';
import { validate } from '../middlewares/validate.js';
import { createPeriodSchema, updatePeriodSchema, periodIdSchema } from '../validators/period.schema.js';
import * as periodsController from '../controllers/periods.controller.js';

const router = Router();

router.use(authenticate);

router.get('/active', requireRole('student', 'advisor', 'admin'), periodsController.getActivePeriod);
router.get('/', requireRole('admin'), periodsController.listPeriods);
router.post('/', requireRole('admin'), validate(createPeriodSchema), periodsController.createPeriod);
router.patch('/:id', requireRole('admin'), validate(updatePeriodSchema), periodsController.updatePeriod);
router.patch('/:id/activate', requireRole('admin'), validate(periodIdSchema), periodsController.activatePeriod);

export default router;
