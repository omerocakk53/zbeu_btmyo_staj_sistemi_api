import { z } from 'zod';

const roleEnum = z.enum(['student', 'advisor', 'admin', 'universitesgksorumlusu']);
const programCodeEnum = z.enum(['BVA', 'AYG', 'OGP']);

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
    programCode: programCodeEnum.optional(),
    classYear: z.coerce.number().int().optional(),
    address: z.string().optional(),
    city: z.string().optional(),
    district: z.string().optional(),
  }).superRefine((val, ctx) => {
    if ((val.role === 'student' || val.role === 'advisor') && !val.programCode) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['programCode'], message: 'Ogrenci ve danisman icin bolum kodu (BVA/AYG/OGP) zorunludur' });
    }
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
