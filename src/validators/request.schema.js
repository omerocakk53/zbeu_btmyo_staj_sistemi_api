import { z } from 'zod';

export const createRequestSchema = {
  body: z.object({
    applicationId: z.string().min(1),
    requestType: z.enum(['date_change', 'extension', 'cancellation', 'sick_leave', 'special_leave', 'document_add', 'unemployment_fund']),
    title: z.string().min(2),
    reason: z.string().min(2),
    newStartDate: z.string().optional(),
    newEndDate: z.string().optional(),
    additionalDays: z.coerce.number().int().min(0).optional().default(0),
    // unemployment fund fields
    salaryPaid: z.coerce.number().optional(),
    bankName: z.string().optional(),
    iban: z.string().optional(),
  }),
};

export const requestIdSchema = { params: z.object({ id: z.string().min(1) }) };

export const reviewRequestSchema = {
  params: z.object({ id: z.string().min(1) }),
  body: z.object({
    action: z.enum(['approve', 'reject']),
    responseNote: z.string().optional().default(''),
  }),
};
