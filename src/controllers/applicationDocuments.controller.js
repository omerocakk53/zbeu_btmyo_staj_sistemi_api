import { asyncHandler } from '../utils/asyncHandler.js';
import { ok } from '../utils/response.js';
import * as docsService from '../services/applicationDocuments.service.js';

export const getFlow = asyncHandler(async (req, res) => {
  return ok(res, await docsService.getFlow(req.params.applicationId, req.user));
});

export const uploadSigned = asyncHandler(async (req, res) => {
  const flow = await docsService.uploadSignedDocument(req.params.applicationId, req.params.code, req.files?.signedFile?.[0] || req.file, req.user);
  return ok(res, flow);
});

export const approve = asyncHandler(async (req, res) => {
  const result = await docsService.approveDocument(req.params.applicationId, req.params.code, req.user, { note: req.body?.note });
  return ok(res, result);
});

export const revision = asyncHandler(async (req, res) => {
  const result = await docsService.requestRevision(req.params.applicationId, req.params.code, req.user, { note: req.body?.note });
  return ok(res, result);
});

export const finalDecision = asyncHandler(async (req, res) => {
  const result = await docsService.submitFinalDecision(req.params.applicationId, req.body, req.user);
  return ok(res, result);
});

export const sendEmployerEvaluation = asyncHandler(async (req, res) => {
  const result = await docsService.sendEmployerEvaluation(req.params.applicationId, req.user);
  return ok(res, result);
});

export const getSignedFile = asyncHandler(async (req, res) => {
  const { fullPath, originalName, mimeType } = await docsService.getSignedFile(req.params.applicationId, req.params.code, req.user);
  res.setHeader('Content-Type', mimeType || 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(originalName)}`);
  return res.sendFile(fullPath);
});


export const getFillData = asyncHandler(async (req, res) => {
  return ok(res, await docsService.getDigitalFormData(req.params.applicationId, req.params.code, req.user));
});

export const saveFillData = asyncHandler(async (req, res) => {
  return ok(res, await docsService.saveDigitalFormData(req.params.applicationId, req.params.code, req.body, req.user));
});

export const saveSgkEntry = asyncHandler(async (req, res) => {
  return ok(res, await docsService.saveSgkEntry(req.params.applicationId, req.body, req.user));
});

export const confirmFillData = asyncHandler(async (req, res) => {
  return ok(res, await docsService.confirmDigitalForm(req.params.applicationId, req.params.code, req.user));
});

export const getFilledPdf = asyncHandler(async (req, res) => {
  const { buffer, originalName } = await docsService.generateFilledPdf(req.params.applicationId, req.params.code, req.user);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(originalName)}`);
  return res.send(buffer);
});

export const listQueue = asyncHandler(async (req, res) => {
  return ok(res, await docsService.listDocumentsQueue(req.user, req.query));
});

// ---- Public (isyeri degerlendirme token) ----
export const getEmployerEvaluation = asyncHandler(async (req, res) => {
  return ok(res, await docsService.getEmployerEvaluationByToken(req.params.token));
});

export const getEmployerFillData = asyncHandler(async (req, res) => {
  return ok(res, await docsService.getEmployerFillDataByToken(req.params.token));
});

export const saveEmployerFillData = asyncHandler(async (req, res) => {
  return ok(res, await docsService.saveEmployerFillDataByToken(req.params.token, req.body));
});

export const confirmEmployerForm = asyncHandler(async (req, res) => {
  return ok(res, await docsService.confirmEmployerFormByToken(req.params.token));
});

export const uploadEmployerEvaluation = asyncHandler(async (req, res) => {
  return ok(res, await docsService.uploadEmployerEvaluationByToken(req.params.token, req.files?.signedFile?.[0] || req.file));
});

export const getEmployerTemplate = asyncHandler(async (req, res) => {
  const { fullPath, originalName, mimeType } = await docsService.getEmployerTemplateByToken(req.params.token);
  res.setHeader('Content-Type', mimeType || 'application/octet-stream');
  res.setHeader('Content-Disposition', `inline; filename*=UTF-8''${encodeURIComponent(originalName)}`);
  return res.sendFile(fullPath);
});
