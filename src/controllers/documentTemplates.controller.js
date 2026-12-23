import { asyncHandler } from '../utils/asyncHandler.js';
import { ok, created } from '../utils/response.js';
import * as templatesService from '../services/documentTemplates.service.js';

export const listTemplates = asyncHandler(async (req, res) => {
  const includeInactive = req.query.includeInactive === 'true' && req.user.role === 'admin';
  return ok(res, await templatesService.listTemplates({ includeInactive }));
});

export const listSteps = asyncHandler(async (_req, res) => {
  return ok(res, await templatesService.listSteps());
});

export const uploadTemplate = asyncHandler(async (req, res) => {
  const result = await templatesService.uploadTemplate(
    { code: req.body.code, title: req.body.title, description: req.body.description, file: req.files?.file?.[0] || req.file },
    req.user.id
  );
  return created(res, result);
});

export const updateTemplate = asyncHandler(async (req, res) => {
  return ok(res, await templatesService.updateTemplate(req.params.id, req.body));
});

export const deactivateTemplate = asyncHandler(async (req, res) => {
  const tpl = await templatesService.updateTemplate(req.params.id, { isActive: false });
  return ok(res, tpl);
});

export const downloadTemplateFile = asyncHandler(async (req, res) => {
  const { fullPath, originalName, mimeType } = await templatesService.getTemplateFile(req.params.id);
  res.setHeader('Content-Type', mimeType || 'application/octet-stream');
  res.setHeader('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(originalName)}`);
  return res.sendFile(fullPath);
});
