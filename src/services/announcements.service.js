import { Announcement } from '../models/Announcement.js';
import { AppError } from '../utils/AppError.js';

export async function listPublishedAnnouncements({ category, limit = 20 } = {}) {
  const filter = { isPublished: true };
  if (category) filter.category = category;
  const parsedLimit = Math.min(Math.max(Number(limit) || 20, 1), 50);
  return Announcement.find(filter)
    .sort({ isPinned: -1, publishedAt: -1 })
    .limit(parsedLimit)
    .lean();
}

export async function listAllAnnouncements() {
  return Announcement.find({}).sort({ isPinned: -1, publishedAt: -1 }).lean();
}

export async function getAnnouncementById(id) {
  const doc = await Announcement.findById(id).lean();
  if (!doc) throw new AppError('Duyuru bulunamadi', 404, 'NOT_FOUND');
  return doc;
}

export async function createAnnouncement(payload, userId) {
  return Announcement.create({ ...payload, createdBy: userId });
}

export async function updateAnnouncement(id, payload) {
  const doc = await Announcement.findByIdAndUpdate(id, payload, { new: true, runValidators: true });
  if (!doc) throw new AppError('Duyuru bulunamadi', 404, 'NOT_FOUND');
  return doc;
}

export async function deleteAnnouncement(id) {
  const doc = await Announcement.findByIdAndDelete(id);
  if (!doc) throw new AppError('Duyuru bulunamadi', 404, 'NOT_FOUND');
  return { deleted: true };
}
