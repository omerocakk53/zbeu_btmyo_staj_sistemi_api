import { Router } from 'express';
import multer from 'multer';
import { authenticate } from '../middlewares/auth.js';
import { requireRole } from '../middlewares/requireRole.js';
import { validate } from '../middlewares/validate.js';
import { createUserSchema, listUsersSchema, userIdParamSchema } from '../validators/user.schema.js';
import * as usersController from '../controllers/users.controller.js';

const router = Router();
const importUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ok = /\.(csv|xlsx|xls)$/i.test(file.originalname || '');
    cb(ok ? null : new Error('Sadece CSV veya Excel dosyasi yuklenebilir'), ok);
  },
});

router.use(authenticate);

router.get('/advisors', requireRole('student', 'admin'), usersController.listAdvisors);
router.get('/import-template', requireRole('admin'), usersController.downloadStudentTemplate);
router.post('/bulk-import', requireRole('admin'), importUpload.single('file'), usersController.bulkImportStudents);
router.get('/', requireRole('admin'), validate(listUsersSchema), usersController.listUsers);
router.get('/:id', requireRole('admin'), validate(userIdParamSchema), usersController.getUserById);
router.post('/', requireRole('admin'), validate(createUserSchema), usersController.createUser);
router.delete('/:id', requireRole('admin'), validate(userIdParamSchema), usersController.deleteUser);

export default router;
