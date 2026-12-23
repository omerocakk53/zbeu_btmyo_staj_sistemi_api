import { z } from 'zod';

export const logIdSchema = { params: z.object({ id: z.string().min(1) }) };
export const appIdParamSchema = { params: z.object({ applicationId: z.string().min(1) }) };

export const updateLogSchema = {
  params: z.object({ id: z.string().min(1) }),
  body: z.object({
    logDate: z.string().optional().default(''),
    department: z.string().optional().default(''),
    workSummary: z.string().optional().default(''),
    learnings: z.string().optional().default(''),
  }),
};
