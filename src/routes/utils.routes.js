import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../middlewares/validate.js';
import { authenticate } from '../middlewares/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ok } from '../utils/response.js';
import { calculateEndDate } from '../services/working-days.service.js';

const router = Router();

const calcSchema = {
  body: z.object({
    startDate: z.string().min(10),
    workDays: z.coerce.number().int().min(1).max(120).default(30),
    daysPerWeek: z.coerce.number().int().refine((v) => [5, 6].includes(v), 'daysPerWeek 5 veya 6 olmali').default(5),
  }),
};

router.post('/calculate-end-date', authenticate, validate(calcSchema), asyncHandler(async (req, res) => {
  return ok(res, calculateEndDate(req.body));
}));

export default router;
