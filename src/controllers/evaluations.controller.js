import { asyncHandler } from '../utils/asyncHandler.js';
import { ok } from '../utils/response.js';
import * as evaluationsService from '../services/evaluations.service.js';

export const getByApplication = asyncHandler(async (req, res) => ok(res, await evaluationsService.getByApplication(req.params.applicationId, req.user)));
export const upsertEvaluation = asyncHandler(async (req, res) => ok(res, await evaluationsService.upsertEvaluation(req.params.applicationId, req.user.id, req.body)));
