import { Router } from 'express';
import { validate } from '../middlewares/validate.js';
import { createSignedPdfUploader } from '../config/upload.js';
import { employerTokenParamSchema, employerFillDataSchema } from '../validators/document.schema.js';
import * as controller from '../controllers/applicationDocuments.controller.js';

const router = Router();
const upload = createSignedPdfUploader('signed', [{ name: 'signedFile', maxCount: 1 }]);

router.get('/employer-evaluation/:token', validate(employerTokenParamSchema), controller.getEmployerEvaluation);
router.get('/employer-evaluation/:token/fill-data', validate(employerTokenParamSchema), controller.getEmployerFillData);
router.put('/employer-evaluation/:token/fill-data', validate(employerFillDataSchema), controller.saveEmployerFillData);
router.post('/employer-evaluation/:token/confirm-form', validate(employerTokenParamSchema), controller.confirmEmployerForm);
router.get('/employer-evaluation/:token/template', validate(employerTokenParamSchema), controller.getEmployerTemplate);
router.post('/employer-evaluation/:token/upload', upload, validate(employerTokenParamSchema), controller.uploadEmployerEvaluation);

export default router;
