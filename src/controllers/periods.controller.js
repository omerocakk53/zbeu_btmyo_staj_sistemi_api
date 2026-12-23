import { asyncHandler } from '../utils/asyncHandler.js';
import { ok, created } from '../utils/response.js';
import * as periodsService from '../services/periods.service.js';

export const listPeriods = asyncHandler(async (_req, res) => {
  return ok(res, await periodsService.listPeriods());
});

export const getActivePeriod = asyncHandler(async (_req, res) => {
  return ok(res, await periodsService.getActivePeriod());
});

export const createPeriod = asyncHandler(async (req, res) => {
  return created(res, await periodsService.createPeriod(req.body));
});

export const updatePeriod = asyncHandler(async (req, res) => {
  return ok(res, await periodsService.updatePeriod(req.params.id, req.body));
});

export const activatePeriod = asyncHandler(async (req, res) => {
  return ok(res, await periodsService.activatePeriod(req.params.id));
});
