import { asyncHandler } from '../utils/asyncHandler.js';
import { ok, created } from '../utils/response.js';
import * as companiesService from '../services/companies.service.js';

export const listCompanies = asyncHandler(async (req, res) => ok(res, await companiesService.listCompanies(req.query)));
export const getCompanyById = asyncHandler(async (req, res) => ok(res, await companiesService.getCompanyById(req.params.id)));
export const createCompany = asyncHandler(async (req, res) => created(res, await companiesService.createCompany(req.body)));
export const updateCompany = asyncHandler(async (req, res) => ok(res, await companiesService.updateCompany(req.params.id, req.body)));
export const deleteCompany = asyncHandler(async (req, res) => ok(res, await companiesService.deleteCompany(req.params.id)));
