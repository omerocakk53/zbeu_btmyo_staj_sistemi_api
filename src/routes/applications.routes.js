import { Router } from 'express';
import { authenticate } from '../middlewares/auth.js';
import { requireRole } from '../middlewares/requireRole.js';
import { validate } from '../middlewares/validate.js';
import { createUploader } from '../config/upload.js';
import {
  createApplicationSchema,
  applicationIdSchema,
  reviewApplicationSchema,
  listApplicationsSchema,
} from '../validators/application.schema.js';
import * as applicationsController from '../controllers/applications.controller.js';

const router = Router();
router.use(authenticate);

const applyUpload = createUploader('applications', [
  { name: 'contractFile', maxCount: 1 },
  { name: 'spasFile', maxCount: 1 },
]);

const extraUpload = createUploader('applications', [
  { name: 'contractFile', maxCount: 1 },
  { name: 'spasFile', maxCount: 1 },
  { name: 'isgFile', maxCount: 1 },
]);

router.get('/me', requireRole('student'), applicationsController.getMyApplication);
router.post('/', requireRole('student'), applyUpload, validate(createApplicationSchema), applicationsController.createApplication);
router.post('/:id/files', requireRole('student'), validate(applicationIdSchema), extraUpload, applicationsController.uploadFiles);

router.get('/', requireRole('advisor', 'admin'), validate(listApplicationsSchema), applicationsController.listApplications);
router.get('/stats/dashboard', requireRole('advisor', 'admin'), applicationsController.getDashboardStats);
router.get('/export/csv', requireRole('admin'), applicationsController.exportApplicationsCsv);
router.get('/:id', requireRole('student', 'advisor', 'admin'), validate(applicationIdSchema), applicationsController.getApplicationById);
router.post('/:id/review', requireRole('advisor'), validate(reviewApplicationSchema), applicationsController.reviewApplication);

export default router;
