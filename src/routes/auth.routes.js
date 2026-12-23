import { Router } from 'express';
import { z } from 'zod';
import { validate } from '../middlewares/validate.js';
import { authenticate } from '../middlewares/auth.js';
import { loginLimiter } from '../middlewares/rateLimit.js';
import { loginSchema } from '../validators/auth.schema.js';
import * as authController from '../controllers/auth.controller.js';

const router = Router();

router.get('/login-challenge', loginLimiter, authController.loginChallenge);
router.post('/login', loginLimiter, validate(loginSchema), authController.login);
router.post('/refresh', validate({ body: z.object({ refreshToken: z.string().min(1) }) }), authController.refresh);
router.post('/logout', authController.logout);
router.get('/me', authenticate, authController.me);

export default router;
