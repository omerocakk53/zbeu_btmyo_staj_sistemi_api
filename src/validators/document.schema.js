import { z } from 'zod';

export const uploadTemplateSchema = {
  body: z.object({
    code: z.string().min(1, 'Belge adimi kodu zorunlu'),
    title: z.string().optional(),
    description: z.string().optional(),
  }),
};

export const templateIdParamSchema = {
  params: z.object({ id: z.string().min(1) }),
};

export const updateTemplateSchema = {
  params: z.object({ id: z.string().min(1) }),
  body: z.object({
    title: z.string().min(1).optional(),
    description: z.string().optional(),
    isActive: z.boolean().optional(),
  }),
};

export const applicationIdParamSchema = {
  params: z.object({ applicationId: z.string().min(1) }),
};

export const applicationStepParamSchema = {
  params: z.object({
    applicationId: z.string().min(1),
    code: z.string().min(1),
  }),
};

export const noteBodySchema = {
  params: z.object({
    applicationId: z.string().min(1),
    code: z.string().min(1),
  }),
  body: z.object({
    note: z.string().optional(),
  }),
};

export const finalDecisionSchema = {
  params: z.object({ applicationId: z.string().min(1) }),
  body: z.object({
    decision: z.enum(['success', 'fail']),
    note: z.string().optional(),
  }),
};

export const queueQuerySchema = {
  query: z.object({
    status: z.string().optional(),
  }),
};

export const employerTokenParamSchema = {
  params: z.object({ token: z.string().min(10) }),
};
