import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { randomUUID } from 'crypto';
import { env } from './env.js';
import { AppError } from '../utils/AppError.js';

const ALLOWED = new Set(['application/pdf', 'image/png', 'image/jpeg', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']);
const ALLOWED_EXT = new Set(['.pdf', '.png', '.jpg', '.jpeg', '.docx']);

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function makeStorage(subdir) {
  return multer.diskStorage({
    destination: (_req, _file, cb) => {
      const dir = path.join(env.uploadDir, subdir);
      ensureDir(dir);
      cb(null, dir);
    },
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const uid = req.user?.id || 'anon';
      cb(null, `${subdir}_${uid}_${randomUUID().slice(0, 8)}${ext}`);
    },
  });
}

function fileFilter(_req, file, cb) {
  const ext = path.extname(file.originalname).toLowerCase();
  if (!ALLOWED.has(file.mimetype) || !ALLOWED_EXT.has(ext)) {
    return cb(new AppError('Gecersiz dosya tipi. Izin verilenler: pdf, png, jpg, jpeg, docx', 400, 'INVALID_FILE_TYPE'));
  }
  cb(null, true);
}

export function createUploader(subdir, fields) {
  const upload = multer({
    storage: makeStorage(subdir),
    fileFilter,
    limits: { fileSize: env.maxFileSizeMb * 1024 * 1024 },
  });
  return fields ? upload.fields(fields) : upload;
}

const TEMPLATE_MIME = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'image/png',
  'image/jpeg',
]);
const TEMPLATE_EXT = new Set(['.pdf', '.doc', '.docx', '.xls', '.xlsx', '.png', '.jpg', '.jpeg']);

// Admin belge sablonlari (pdf/doc/docx/xls/xlsx/png/jpg)
export function createTemplateUploader(subdir, fields) {
  const upload = multer({
    storage: makeStorage(subdir),
    fileFilter: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      if (!TEMPLATE_MIME.has(file.mimetype) || !TEMPLATE_EXT.has(ext)) {
        return cb(new AppError('Gecersiz sablon dosya tipi. Izin verilenler: pdf, doc, docx, xls, xlsx, png, jpg', 400, 'INVALID_FILE_TYPE'));
      }
      cb(null, true);
    },
    limits: { fileSize: env.maxFileSizeMb * 1024 * 1024 },
  });
  return fields ? upload.fields(fields) : upload;
}

// Imzali taranmis belgeler: sadece PDF
export function createSignedPdfUploader(subdir, fields, maxSizeMb = 30) {
  const upload = multer({
    storage: makeStorage(subdir),
    fileFilter: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      if (file.mimetype !== 'application/pdf' || ext !== '.pdf') {
        return cb(new AppError('Sadece imzali taranmis PDF dosyasi yukleyebilirsiniz', 400, 'ONLY_PDF_ALLOWED'));
      }
      cb(null, true);
    },
    limits: { fileSize: maxSizeMb * 1024 * 1024 },
  });
  return fields ? upload.fields(fields) : upload;
}
