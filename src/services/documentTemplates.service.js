import fs from 'fs';
import path from 'path';
import { DocumentTemplate } from '../models/DocumentTemplate.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import { DOCUMENT_STEPS, DOCUMENT_STEP_MAP } from '../utils/documentFlow.js';

export async function listTemplates({ includeInactive = false } = {}) {
  const filter = includeInactive ? {} : { isActive: true };
  const items = await DocumentTemplate.find(filter).sort({ step: 1 });
  return items;
}

export async function listSteps() {
  const templates = await DocumentTemplate.find({ isActive: true });
  const byCode = Object.fromEntries(templates.map((t) => [t.code, t]));

  return DOCUMENT_STEPS.map((step) => {
    const tpl = byCode[step.code];
    return {
      ...step,
      hasTemplate: Boolean(tpl?.fileName),
      template: tpl
        ? {
            id: tpl._id,
            originalName: tpl.originalName,
            mimeType: tpl.mimeType,
            size: tpl.size,
            version: tpl.version,
            updatedAt: tpl.updatedAt,
          }
        : null,
    };
  });
}

export async function uploadTemplate({ code, title, description, file }, adminId) {
  const stepDef = DOCUMENT_STEP_MAP[code];
  if (!stepDef) throw new AppError('Gecersiz belge adimi kodu', 400, 'INVALID_STEP_CODE');
  if (!file) throw new AppError('Sablon dosyasi yukleyiniz', 400, 'FILE_REQUIRED');

  const existing = await DocumentTemplate.findOne({ code });
  if (existing) {
    existing.fileName = file.filename;
    existing.originalName = file.originalname;
    existing.mimeType = file.mimetype;
    existing.size = file.size;
    existing.version = (existing.version || 1) + 1;
    existing.isActive = true;
    existing.uploadedBy = adminId;
    if (title) existing.title = title;
    if (description !== undefined && description !== null && description !== '') existing.description = description;
    await existing.save();
    return existing;
  }

  const created = await DocumentTemplate.create({
    code,
    step: stepDef.step,
    title: title || stepDef.title,
    description: description ?? stepDef.description,
    fileName: file.filename,
    originalName: file.originalname,
    mimeType: file.mimetype,
    size: file.size,
    version: 1,
    isActive: true,
    uploadedBy: adminId,
  });
  return created;
}

export async function updateTemplate(id, payload) {
  const tpl = await DocumentTemplate.findById(id);
  if (!tpl) throw new AppError('Sablon bulunamadi', 404, 'NOT_FOUND');
  if (payload.title !== undefined) tpl.title = payload.title;
  if (payload.description !== undefined) tpl.description = payload.description;
  if (payload.isActive !== undefined) tpl.isActive = payload.isActive;
  await tpl.save();
  return tpl;
}

export function resolveTemplateFilePath(tpl) {
  if (!tpl?.fileName) throw new AppError('Sablon dosyasi bulunamadi', 404, 'NOT_FOUND');
  const root = path.resolve(env.uploadDir, 'templates');
  const full = path.join(root, path.basename(tpl.fileName));
  if (!fs.existsSync(full)) throw new AppError('Sablon dosyasi diskte bulunamadi', 404, 'NOT_FOUND');
  return full;
}

export async function getTemplateFile(id) {
  const tpl = await DocumentTemplate.findById(id);
  if (!tpl) throw new AppError('Sablon bulunamadi', 404, 'NOT_FOUND');
  return { fullPath: resolveTemplateFilePath(tpl), originalName: tpl.originalName || tpl.fileName, mimeType: tpl.mimeType };
}

export async function getActiveTemplateByCode(code) {
  const tpl = await DocumentTemplate.findOne({ code, isActive: true });
  return tpl;
}
