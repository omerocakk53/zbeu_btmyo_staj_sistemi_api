import { Router } from 'express';
import { authenticate } from '../middlewares/auth.js';
import { requireRole } from '../middlewares/requireRole.js';
import { validate } from '../middlewares/validate.js';
import { createUserSchema, listUsersSchema, userIdParamSchema } from '../validators/user.schema.js';
import * as usersController from '../controllers/users.controller.js';

const router = Router();

router.use(authenticate);

router.get('/advisors', requireRole('student', 'admin'), usersController.listAdvisors);
router.get('/', requireRole('admin'), validate(listUsersSchema), usersController.listUsers);
router.get('/:id', requireRole('admin'), validate(userIdParamSchema), usersController.getUserById);
router.post('/', requireRole('admin'), validate(createUserSchema), usersController.createUser);
router.delete('/:id', requireRole('admin'), validate(userIdParamSchema), usersController.deleteUser);

export default router;
