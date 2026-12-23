import { z } from 'zod';

const roleEnum = z.enum(['student', 'advisor', 'admin', 'universitesgksorumlusu']);

export const createUserSchema = {
  body: z.object({
    role: roleEnum,
    email: z.string().email('Gecerli e-posta giriniz'),
    password: z.string().min(6, 'Sifre en az 6 karakter olmali'),
    fullName: z.string().min(2, 'Ad soyad zorunlu'),
    tcNo: z.string().optional(),
    studentNo: z.string().optional(),
    gender: z.string().optional(),
    phone: z.string().optional(),
    birthDate: z.string().optional(),
    birthPlace: z.string().optional(),
    department: z.string().optional(),
    program: z.string().optional(),
    classYear: z.coerce.number().int().optional(),
    address: z.string().optional(),
    city: z.string().optional(),
    district: z.string().optional(),
  }),
};

export const listUsersSchema = {
  query: z.object({
    role: roleEnum.optional(),
    q: z.string().optional(),
  }),
};

export const userIdParamSchema = {
  params: z.object({
    id: z.string().min(1),
  }),
};
