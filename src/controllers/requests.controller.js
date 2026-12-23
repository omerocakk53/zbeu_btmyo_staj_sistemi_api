import { asyncHandler } from '../utils/asyncHandler.js';
import { ok, created } from '../utils/response.js';
import * as requestsService from '../services/requests.service.js';

export const listMyRequests = asyncHandler(async (req, res) => ok(res, await requestsService.listMyRequests(req.user.id)));
export const createRequest = asyncHandler(async (req, res) => created(res, await requestsService.createRequest(req.user.id, req.body, req.files)));
export const listRequests = asyncHandler(async (req, res) => ok(res, await requestsService.listRequests(req.user)));
export const reviewRequest = asyncHandler(async (req, res) => ok(res, await requestsService.reviewRequest(req.params.id, req.body, req.user)));
