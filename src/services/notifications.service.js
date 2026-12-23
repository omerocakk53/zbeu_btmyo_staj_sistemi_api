import { Notification } from '../models/Notification.js';

export async function createNotification({ userId, title, message, link = null }) {
  if (!userId) return null;
  return Notification.create({ userId, title, message, link });
}

export async function listNotifications(userId) {
  return Notification.find({ userId }).sort({ createdAt: -1 }).limit(50);
}

export async function getUnreadCount(userId) {
  return Notification.countDocuments({ userId, isRead: false });
}

export async function markAllRead(userId) {
  await Notification.updateMany({ userId, isRead: false }, { isRead: true });
  return { ok: true };
}

export async function markOneRead(userId, id) {
  await Notification.updateOne({ _id: id, userId }, { isRead: true });
  return { ok: true };
}
