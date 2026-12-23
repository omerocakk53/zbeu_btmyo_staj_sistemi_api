import { z } from 'zod';

const companyBody = z.object({
  name: z.string().min(2, 'Firma adi zorunlu'),
  sector: z.string().optional(),
  taxNo: z.string().optional(),
  taxOffice: z.string().optional(),
  sgkNo: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().email().optional().or(z.literal('')),
  website: z.string().optional(),
  city: z.string().optional(),
  district: z.string().optional(),
  address: z.string().optional(),
  employeeCount: z.coerce.number().int().optional(),
  isVerified: z.boolean().optional(),
});

export const createCompanySchema = { body: companyBody };
export const updateCompanySchema = {
  params: z.object({ id: z.string().min(1) }),
  body: companyBody.partial(),
};
export const companyIdSchema = { params: z.object({ id: z.string().min(1) }) };
export const listCompaniesSchema = {
  query: z.object({ q: z.string().optional(), city: z.string().optional() }),
};
