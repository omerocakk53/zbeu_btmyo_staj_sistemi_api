import { Router } from 'express';
import { authenticate } from '../middlewares/auth.js';
import { requireRole } from '../middlewares/requireRole.js';
import { validate } from '../middlewares/validate.js';
import { createUploader } from '../config/upload.js';
import { createRequestSchema, requestIdSchema, reviewRequestSchema } from '../validators/request.schema.js';
import * as requestsController from '../controllers/requests.controller.js';

const router = Router();
router.use(authenticate);

const upload = createUploader('requests', [
  { name: 'documentFile', maxCount: 1 },
  { name: 'salarySlipFile', maxCount: 1 },
]);

router.get('/me', requireRole('student'), requestsController.listMyRequests);
router.post('/', requireRole('student'), upload, validate(createRequestSchema), requestsController.createRequest);
router.get('/', requireRole('advisor', 'admin'), requestsController.listRequests);
router.post('/:id/review', requireRole('advisor'), validate(reviewRequestSchema), requestsController.reviewRequest);

export default router;
