import { z } from 'zod';

export const loginSchema = {
  body: z.object({
    identifier: z.string().min(1, 'Kullanici bilgisi zorunlu'),
    password: z.string().min(1, 'Sifre zorunlu'),
  }),
};
