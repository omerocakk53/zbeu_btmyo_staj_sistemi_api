import { Router } from 'express';
import { authenticate } from '../middlewares/auth.js';
import { requireRole } from '../middlewares/requireRole.js';
import { validate } from '../middlewares/validate.js';
import { createTemplateUploader } from '../config/upload.js';
import { uploadTemplateSchema, templateIdParamSchema, updateTemplateSchema } from '../validators/document.schema.js';
import * as templatesController from '../controllers/documentTemplates.controller.js';

const router = Router();
router.use(authenticate);

const upload = createTemplateUploader('templates', [{ name: 'file', maxCount: 1 }]);

router.get('/', requireRole('student', 'advisor', 'admin', 'universitesgksorumlusu'), templatesController.listTemplates);
router.get('/steps', requireRole('student', 'advisor', 'admin', 'universitesgksorumlusu'), templatesController.listSteps);
router.get('/:id/file', requireRole('student', 'advisor', 'admin', 'universitesgksorumlusu'), validate(templateIdParamSchema), templatesController.downloadTemplateFile);
router.post('/', requireRole('admin'), upload, validate(uploadTemplateSchema), templatesController.uploadTemplate);
router.patch('/:id', requireRole('admin'), validate(updateTemplateSchema), templatesController.updateTemplate);
router.delete('/:id', requireRole('admin'), validate(templateIdParamSchema), templatesController.deactivateTemplate);

export default router;
