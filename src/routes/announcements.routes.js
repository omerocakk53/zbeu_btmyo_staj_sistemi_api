import { Router } from 'express';
import { authenticate } from '../middlewares/auth.js';
import { requireRole } from '../middlewares/requireRole.js';
import { validate } from '../middlewares/validate.js';
import { createAnnouncementSchema, updateAnnouncementSchema, announcementIdSchema } from '../validators/announcement.schema.js';
import * as controller from '../controllers/announcements.controller.js';

const router = Router();

// Ana sayfa duyuru akisi herkese acik (veri backend'de)
router.get('/', controller.listPublic);

router.get('/admin/all', authenticate, requireRole('admin'), controller.listAll);
router.post('/', authenticate, requireRole('admin'), validate(createAnnouncementSchema), controller.createOne);
router.patch('/:id', authenticate, requireRole('admin'), validate(updateAnnouncementSchema), controller.updateOne);
router.delete('/:id', authenticate, requireRole('admin'), validate(announcementIdSchema), controller.deleteOne);

router.get('/:id', validate(announcementIdSchema), controller.getOne);

export default router;
