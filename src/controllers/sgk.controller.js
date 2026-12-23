import { asyncHandler } from '../utils/asyncHandler.js';
import { ok } from '../utils/response.js';
import * as sgkService from '../services/sgk.service.js';

export const listSgkApplications = asyncHandler(async (_req, res) => ok(res, await sgkService.listSgkApplications()));
export const processSgk = asyncHandler(async (req, res) => ok(res, await sgkService.processSgk(req.params.id, req.body, req.files)));
