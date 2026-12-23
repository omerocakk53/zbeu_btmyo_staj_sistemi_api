import { asyncHandler } from '../utils/asyncHandler.js';
import { ok } from '../utils/response.js';
import * as diariesService from '../services/diaries.service.js';

export const getMyDiary = asyncHandler(async (req, res) => ok(res, await diariesService.getMyDiary(req.user.id)));
export const getDiaryByApplication = asyncHandler(async (req, res) => ok(res, await diariesService.getDiaryByApplication(req.params.applicationId, req.user)));
export const updateLog = asyncHandler(async (req, res) => ok(res, await diariesService.updateLog(req.params.id, req.user.id, req.body)));
export const submitDiary = asyncHandler(async (req, res) => ok(res, await diariesService.submitDiary(req.params.applicationId, req.user.id)));
export const listPendingDiaries = asyncHandler(async (req, res) => ok(res, await diariesService.listPendingDiaries(req.user)));
