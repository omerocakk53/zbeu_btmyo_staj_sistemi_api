import { z } from 'zod';

const boolFromForm = z.preprocess((v) => {
  if (v === 'true' || v === '1' || v === 1 || v === true || v === 'on') return true;
  if (v === 'false' || v === '0' || v === 0 || v === false || v === '' || v === undefined) return false;
  return v;
}, z.boolean());

export const createApplicationSchema = {
  body: z.object({
    periodId: z.string().optional(),
    advisorId: z.string().optional(),
    companyId: z.string().optional(),

    startDate: z.string().min(10, 'Baslangic tarihi zorunlu'),
    endDate: z.string().min(10, 'Bitis tarihi zorunlu'),
    workDaysCount: z.coerce.number().int().min(1).default(30),
    daysPerWeek: z.coerce.number().int().refine((v) => [5, 6].includes(v)).default(5),
    worksSaturday: boolFromForm.optional().default(false),
    insuranceType: z.string().optional(),
    studentNotes: z.string().optional(),

    companyName: z.string().min(2, 'Firma adi zorunlu'),
    companySector: z.string().optional(),
    companyTaxNo: z.string().optional(),
    companySgkNo: z.string().optional(),
    companyCity: z.string().optional(),
    companyDistrict: z.string().optional(),
    companyAddress: z.string().optional(),
    companyPhone: z.string().optional(),
    companyEmail: z.string().optional(),
    companyWebsite: z.string().optional(),

    internshipDepartment: z.string().optional(),
    companyRepName: z.string().optional(),
    companyRepTitle: z.string().optional(),
    companyRepPhone: z.string().optional(),
    companyRepEmail: z.string().optional(),
    supervisorName: z.string().optional(),
    supervisorTitle: z.string().optional(),
    supervisorPhone: z.string().optional(),
    supervisorEmail: z.string().optional(),
  }),
};

export const applicationIdSchema = {
  params: z.object({ id: z.string().min(1) }),
};

export const reviewApplicationSchema = {
  params: z.object({ id: z.string().min(1) }),
  body: z.object({
    action: z.enum(['approve', 'return', 'reject']),
    note: z.string().optional().default(''),
  }),
};

export const listApplicationsSchema = {
  query: z.object({
    status: z.string().optional(),
    q: z.string().optional(),
  }),
};
