import { asyncHandler } from '../utils/asyncHandler.js';
import { ok } from '../utils/response.js';
import * as notificationsService from '../services/notifications.service.js';

export const listMyNotifications = asyncHandler(async (req, res) => {
  return ok(res, await notificationsService.listNotifications(req.user.id));
});

export const getUnreadCount = asyncHandler(async (req, res) => {
  const count = await notificationsService.getUnreadCount(req.user.id);
  return ok(res, { count });
});

export const markAllRead = asyncHandler(async (req, res) => {
  return ok(res, await notificationsService.markAllRead(req.user.id));
});

export const markOneRead = asyncHandler(async (req, res) => {
  return ok(res, await notificationsService.markOneRead(req.user.id, req.params.id));
});
