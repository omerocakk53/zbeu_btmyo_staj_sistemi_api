import { z } from 'zod';

const periodBody = z.object({
  title: z.string().min(2, 'Donem adi zorunlu'),
  academicYear: z.string().min(4, 'Akademik yil zorunlu'),
  startDate: z.string().min(10, 'Baslangic tarihi zorunlu'),
  endDate: z.string().min(10, 'Bitis tarihi zorunlu'),
  deadline: z.string().min(10, 'Son basvuru tarihi zorunlu'),
  isActive: z.boolean().optional().default(true),
});

export const createPeriodSchema = { body: periodBody };
export const updatePeriodSchema = {
  params: z.object({ id: z.string().min(1) }),
  body: periodBody.partial(),
};
export const periodIdSchema = { params: z.object({ id: z.string().min(1) }) };
