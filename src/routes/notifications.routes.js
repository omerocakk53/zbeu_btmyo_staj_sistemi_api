import { Router } from 'express';
import { authenticate } from '../middlewares/auth.js';
import * as notificationsController from '../controllers/notifications.controller.js';

const router = Router();
router.use(authenticate);

router.get('/', notificationsController.listMyNotifications);
router.get('/unread-count', notificationsController.getUnreadCount);
router.patch('/read-all', notificationsController.markAllRead);
router.patch('/:id/read', notificationsController.markOneRead);

export default router;
