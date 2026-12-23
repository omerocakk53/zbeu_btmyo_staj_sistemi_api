import { z } from 'zod';

export const loginSchema = {
  body: z.object({
    identifier: z.string().min(1, 'Kullanici bilgisi zorunlu'),
    password: z.string().min(1, 'Sifre zorunlu'),
    // Bot dogrulamasi (arka plan): honeypot bos olmali, challenge token gecerli olmali.
    challengeToken: z.string().min(1, 'Dogrulama gerekli'),
    website: z.string().max(0, 'Gecersiz istek').optional().default(''),
    formStartedAt: z.coerce.number().int().positive(),
  }),
};

