import { Router } from 'express';
import fs from 'fs';
import path from 'path';
import { authenticate } from '../middlewares/auth.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import { Application } from '../models/Application.js';
import { Request } from '../models/Request.js';

const router = Router();
router.use(authenticate);

router.get('/:storedName', async (req, res, next) => {
  try {
    const safe = path.basename(req.params.storedName);

    // DB referans kontrolu: dosya sistemdeki herhangi bir isim degil, kayitli dosya olmali
    const appRef = await Application.findOne({
      $or: [
        { contractFile: safe }, { spasFile: safe }, { isgFile: safe }, { sgkDocumentFile: safe },
      ],
    }).select('userId advisorId');

    const reqRef = !appRef ? await Request.findOne({
      $or: [{ documentFile: safe }, { salarySlipFile: safe }],
    }).select('userId') : null;

    if (!appRef && !reqRef) return next(new AppError('Dosya bulunamadi', 404, 'NOT_FOUND'));

    // Yetki: owner, advisor, admin
    const isAdmin = req.user.role === 'admin';
    const isAdvisor = req.user.role === 'advisor';
    const isOwner = (appRef && appRef.userId?.toString() === req.user.id) || (reqRef && reqRef.userId?.toString() === req.user.id);
    if (!isAdmin && !isAdvisor && !isOwner) return next(new AppError('Bu dosyaya erisim yetkiniz yok', 403, 'FORBIDDEN'));

    const uploadsRoot = path.resolve(env.uploadDir);
    const candidates = ['applications', 'requests', 'sgk', ''].map((sub) => path.join(uploadsRoot, sub, safe));
    const found = candidates.find((p) => fs.existsSync(p));
    if (!found) return next(new AppError('Dosya bulunamadi', 404, 'NOT_FOUND'));
    return res.sendFile(found);
  } catch (err) {
    return next(err);
  }
});

export default router;
