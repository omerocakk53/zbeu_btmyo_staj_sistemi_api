import { asyncHandler } from '../utils/asyncHandler.js';
import { ok, created } from '../utils/response.js';
import * as applicationsService from '../services/applications.service.js';

export const getMyApplication = asyncHandler(async (req, res) => {
  const app = await applicationsService.getMyApplication(req.user.id);
  return ok(res, app);
});

export const createApplication = asyncHandler(async (req, res) => {
  const result = await applicationsService.createOrUpdateApplication(req.user.id, req.body, req.files);
  if (result.created) return created(res, result.application);
  return ok(res, result.application);
});

export const uploadFiles = asyncHandler(async (req, res) => {
  const app = await applicationsService.uploadApplicationFiles(req.user.id, req.params.id, req.files);
  return ok(res, app);
});

export const listApplications = asyncHandler(async (req, res) => {
  const apps = await applicationsService.listApplications(req.query, req.user);
  return ok(res, apps);
});

export const getApplicationById = asyncHandler(async (req, res) => {
  const app = await applicationsService.getApplicationById(req.params.id, req.user);
  return ok(res, app);
});

export const reviewApplication = asyncHandler(async (req, res) => {
  const app = await applicationsService.reviewApplication(req.params.id, req.body, req.user);
  return ok(res, app);
});


export const getDashboardStats = asyncHandler(async (req, res) => {
  return ok(res, await applicationsService.getDashboardStats(req.user));
});

export const exportApplicationsCsv = asyncHandler(async (_req, res) => {
  const csv = await applicationsService.exportApplicationsCsv();
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="zbeu_btmyo_staj_listesi.csv"');
  return res.status(200).send('\uFEFF' + csv);
});
