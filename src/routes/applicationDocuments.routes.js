import { Router } from 'express';
import { authenticate } from '../middlewares/auth.js';
import { requireRole } from '../middlewares/requireRole.js';
import { validate } from '../middlewares/validate.js';
import { createSignedPdfUploader } from '../config/upload.js';
import {
  applicationIdParamSchema,
  applicationStepParamSchema,
  noteBodySchema,
  finalDecisionSchema,
  queueQuerySchema,
  fillDataSchema,
  sgkEntrySchema,
} from '../validators/document.schema.js';
import * as controller from '../controllers/applicationDocuments.controller.js';

const router = Router();
router.use(authenticate);

const upload = createSignedPdfUploader('signed', [{ name: 'signedFile', maxCount: 1 }]);
const ALL = requireRole('student', 'advisor', 'admin', 'universitesgksorumlusu');

router.get('/queue', requireRole('advisor', 'admin', 'universitesgksorumlusu'), validate(queueQuerySchema), controller.listQueue);
router.get('/:applicationId', ALL, validate(applicationIdParamSchema), controller.getFlow);
router.get('/:applicationId/:code/file', ALL, validate(applicationStepParamSchema), controller.getSignedFile);
router.get('/:applicationId/:code/fill-data', ALL, validate(applicationStepParamSchema), controller.getFillData);
router.put('/:applicationId/:code/fill-data', ALL, validate(fillDataSchema), controller.saveFillData);
router.post('/:applicationId/:code/confirm-form', ALL, validate(applicationStepParamSchema), controller.confirmFillData);
router.get('/:applicationId/:code/filled-pdf', ALL, validate(applicationStepParamSchema), controller.getFilledPdf);
router.put('/:applicationId/sgk-entry', requireRole('universitesgksorumlusu', 'admin'), validate(sgkEntrySchema), controller.saveSgkEntry);
router.post('/:applicationId/:code/upload-signed', ALL, upload, validate(applicationStepParamSchema), controller.uploadSigned);
router.post('/:applicationId/:code/approve', requireRole('advisor', 'admin', 'universitesgksorumlusu'), validate(noteBodySchema), controller.approve);
router.post('/:applicationId/:code/revision', requireRole('advisor', 'admin', 'universitesgksorumlusu'), validate(noteBodySchema), controller.revision);
router.post('/:applicationId/final-decision', requireRole('advisor', 'admin'), validate(finalDecisionSchema), controller.finalDecision);
router.post('/:applicationId/send-employer-evaluation', requireRole('student', 'advisor', 'admin'), validate(applicationIdParamSchema), controller.sendEmployerEvaluation);

export default router;
