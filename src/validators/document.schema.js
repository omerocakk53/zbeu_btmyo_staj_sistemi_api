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

export const fillDataSchema = {
  params: z.object({ applicationId: z.string().min(1), code: z.string().min(1) }),
  body: z.object({
    studentFullName: z.string().max(90).optional(),
    tcNo: z.string().max(20).optional(),
    studentNo: z.string().max(30).optional(),
    phone: z.string().max(30).optional(),
    academicYear: z.string().max(30).optional(),
    email: z.string().max(90).optional(),
    fatherMother: z.string().max(90).optional(),
    birthPlaceDate: z.string().max(90).optional(),
    companyName: z.string().max(160).optional(),
    companyAddress: z.string().max(200).optional(),
    companySector: z.string().max(120).optional(),
    companyPhoneEmail: z.string().max(120).optional(),
    supervisorFullName: z.string().max(90).optional(),
    supervisorTitle: z.string().max(80).optional(),
    supervisorEmail: z.string().max(90).optional(),
    startDate: z.string().max(20).optional(),
    endDate: z.string().max(20).optional(),
    docDate: z.string().max(20).optional(),
    advisorName: z.string().max(90).optional(),
    program: z.string().max(120).optional(),
  }),
};
