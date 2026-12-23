import { Router } from 'express';
import fs from 'fs';
import path from 'path';
import { authenticate } from '../middlewares/auth.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

const router = Router();
router.use(authenticate);

router.get('/:storedName', (req, res, next) => {
  const safe = path.basename(req.params.storedName);
  // search in uploads subdirs
  const uploadsRoot = path.resolve(env.uploadDir);
  const candidates = [];
  for (const sub of ['applications', 'requests', 'sgk', '']) {
    candidates.push(path.join(uploadsRoot, sub, safe));
  }
  const found = candidates.find((p) => fs.existsSync(p));
  if (!found) return next(new AppError('Dosya bulunamadi', 404, 'NOT_FOUND'));
  return res.sendFile(found);
});

export default router;
