import { asyncHandler } from '../utils/asyncHandler.js';
import { ok } from '../utils/response.js';
import * as documentsService from '../services/documents.service.js';

export const getContractData = asyncHandler(async (req, res) => ok(res, await documentsService.getContractData(req.params.applicationId, req.user)));
export const getOfficialLetterData = asyncHandler(async (req, res) => ok(res, await documentsService.getOfficialLetterData(req.params.applicationId, req.user)));
export const getDiaryData = asyncHandler(async (req, res) => ok(res, await documentsService.getDiaryData(req.params.applicationId, req.user)));
export const getUnemploymentData = asyncHandler(async (req, res) => ok(res, await documentsService.getUnemploymentData(req.params.applicationId, req.user)));
