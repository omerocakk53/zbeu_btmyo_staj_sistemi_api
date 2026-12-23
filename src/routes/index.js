import { Router } from 'express';
import authRoutes from './auth.routes.js';
import usersRoutes from './users.routes.js';
import periodsRoutes from './periods.routes.js';
import companiesRoutes from './companies.routes.js';
import applicationsRoutes from './applications.routes.js';
import notificationsRoutes from './notifications.routes.js';
import diariesRoutes from './diaries.routes.js';
import requestsRoutes from './requests.routes.js';
import unemploymentRoutes from './unemployment.routes.js';
import sgkRoutes from './sgk.routes.js';
import evaluationsRoutes from './evaluations.routes.js';
import documentsRoutes from './documents.routes.js';
import documentTemplatesRoutes from './documentTemplates.routes.js';
import applicationDocumentsRoutes from './applicationDocuments.routes.js';
import publicRoutes from './public.routes.js';
import filesRoutes from './files.routes.js';
import utilsRoutes from './utils.routes.js';
import announcementsRoutes from './announcements.routes.js';
import { openapiSpec } from '../docs/openapi.js';

const router = Router();

router.get('/health', (_req, res) => {
  res.json({ success: true, data: { status: 'ok', service: 'zbeu-staj-api' } });
});
router.get('/docs', (_req, res) => res.json(openapiSpec));

router.use('/auth', authRoutes);
router.use('/users', usersRoutes);
router.use('/periods', periodsRoutes);
router.use('/companies', companiesRoutes);
router.use('/applications', applicationsRoutes);
router.use('/diaries', diariesRoutes);
router.use('/requests', requestsRoutes);
router.use('/unemployment-fund', unemploymentRoutes);
router.use('/sgk', sgkRoutes);
router.use('/evaluations', evaluationsRoutes);
router.use('/notifications', notificationsRoutes);
router.use('/documents', documentsRoutes);
router.use('/document-templates', documentTemplatesRoutes);
router.use('/application-documents', applicationDocumentsRoutes);
router.use('/public', publicRoutes);
router.use('/files', filesRoutes);
router.use('/utils', utilsRoutes);
router.use('/announcements', announcementsRoutes);

export default router;
