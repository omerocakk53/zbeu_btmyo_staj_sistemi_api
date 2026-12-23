import { asyncHandler } from '../utils/asyncHandler.js';
import { ok } from '../utils/response.js';
import * as authService from '../services/auth.service.js';

export const loginChallenge = asyncHandler(async (_req, res) => ok(res, authService.createLoginChallenge()));
export const login = asyncHandler(async (req, res) => ok(res, await authService.login(req.body)));
export const refresh = asyncHandler(async (req, res) => ok(res, await authService.refresh(req.body.refreshToken)));
export const logout = asyncHandler(async (_req, res) => ok(res, { ok: true }));
export const me = asyncHandler(async (req, res) => ok(res, await authService.getMe(req.user.id)));
