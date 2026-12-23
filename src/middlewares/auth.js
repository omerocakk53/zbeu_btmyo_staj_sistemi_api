import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

export function authenticate(req, _res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;

  if (!token) {
    return next(new AppError('Yetkilendirme gerekli', 401, 'UNAUTHORIZED'));
  }

  try {
    const payload = jwt.verify(token, env.jwtAccessSecret);
    if (payload.type !== 'access') throw new Error('bad token type');
    req.user = { id: payload.sub, role: payload.role, email: payload.email };
    return next();
  } catch {
    return next(new AppError('Gecersiz veya suresi dolmus token', 401, 'UNAUTHORIZED'));
  }
}
