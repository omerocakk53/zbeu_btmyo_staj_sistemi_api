import { asyncHandler } from '../utils/asyncHandler.js';
import { ok, created } from '../utils/response.js';
import * as usersService from '../services/users.service.js';

export const listUsers = asyncHandler(async (req, res) => {
  const users = await usersService.listUsers(req.query);
  return ok(res, users);
});

export const getUserById = asyncHandler(async (req, res) => {
  const user = await usersService.getUserById(req.params.id);
  return ok(res, user);
});

export const createUser = asyncHandler(async (req, res) => {
  const user = await usersService.createUser(req.body);
  return created(res, user);
});

export const listAdvisors = asyncHandler(async (req, res) => {
  const advisors = await usersService.listAdvisors();
  return ok(res, advisors);
});

export const deleteUser = asyncHandler(async (req, res) => {
  const result = await usersService.deleteUser(req.params.id, req.user.id);
  return ok(res, result);
});
