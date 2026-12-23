import { asyncHandler } from '../utils/asyncHandler.js';
import { ok, created } from '../utils/response.js';
import * as service from '../services/announcements.service.js';

export const listPublic = asyncHandler(async (req, res) =>
  ok(res, await service.listPublishedAnnouncements({ category: req.query.category, limit: req.query.limit }))
);
export const listAll = asyncHandler(async (_req, res) => ok(res, await service.listAllAnnouncements()));
export const getOne = asyncHandler(async (req, res) => ok(res, await service.getAnnouncementById(req.params.id)));
export const createOne = asyncHandler(async (req, res) => created(res, await service.createAnnouncement(req.body, req.user.id)));
export const updateOne = asyncHandler(async (req, res) => ok(res, await service.updateAnnouncement(req.params.id, req.body)));
export const deleteOne = asyncHandler(async (req, res) => ok(res, await service.deleteAnnouncement(req.params.id)));
