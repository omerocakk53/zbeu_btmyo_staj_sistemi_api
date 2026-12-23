import { AppError } from '../utils/AppError.js';

export function notFound(req, _res, next) {
  next(new AppError(`Endpoint bulunamadi: ${req.method} ${req.originalUrl}`, 404, 'NOT_FOUND'));
}
