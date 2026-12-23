import { Router } from 'express';
import { authenticate } from '../middlewares/auth.js';
import { requireRole } from '../middlewares/requireRole.js';
import { validate } from '../middlewares/validate.js';
import { createCompanySchema, updateCompanySchema, companyIdSchema, listCompaniesSchema } from '../validators/company.schema.js';
import * as companiesController from '../controllers/companies.controller.js';

const router = Router();
router.use(authenticate);

router.get('/', requireRole('student', 'advisor', 'admin'), validate(listCompaniesSchema), companiesController.listCompanies);
router.get('/:id', requireRole('student', 'advisor', 'admin'), validate(companyIdSchema), companiesController.getCompanyById);
router.post('/', requireRole('admin'), validate(createCompanySchema), companiesController.createCompany);
router.patch('/:id', requireRole('admin'), validate(updateCompanySchema), companiesController.updateCompany);
router.delete('/:id', requireRole('admin'), validate(companyIdSchema), companiesController.deleteCompany);

export default router;
