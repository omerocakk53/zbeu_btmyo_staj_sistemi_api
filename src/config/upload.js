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
