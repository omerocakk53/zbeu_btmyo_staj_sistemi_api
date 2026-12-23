import { AppError } from '../utils/AppError.js';

export function requireRole(...roles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError('Yetkilendirme gerekli', 401, 'UNAUTHORIZED'));
    }
    if (!roles.includes(req.user.role)) {
      return next(new AppError('Bu islem icin yetkiniz yok', 403, 'FORBIDDEN'));
    }
    return next();
  };
}
