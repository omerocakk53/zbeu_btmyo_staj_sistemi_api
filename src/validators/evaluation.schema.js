import { z } from 'zod';

const boolish = z.preprocess((v) => v === true || v === '1' || v === 1 || v === 'true', z.boolean());

export const evaluationAppParam = { params: z.object({ applicationId: z.string().min(1) }) };

export const upsertEvaluationSchema = {
  params: z.object({ applicationId: z.string().min(1) }),
  body: z.object({
    commissionQ1: boolish.optional().default(true),
    commissionQ2: boolish.optional().default(true),
    commissionQ3: boolish.optional().default(true),
    commissionQ4: boolish.optional().default(true),

    gradeInterest: z.coerce.number().int().min(0).max(100).default(85),
    gradeAttendance: z.coerce.number().int().min(0).max(100).default(95),
    gradeLearning: z.coerce.number().int().min(0).max(100).default(90),
    gradeResponsibility: z.coerce.number().int().min(0).max(100).default(85),
    gradeEfficiency: z.coerce.number().int().min(0).max(100).default(85),
    gradeDiscipline: z.coerce.number().int().min(0).max(100).default(90),
    gradeTimeMgmt: z.coerce.number().int().min(0).max(100).default(85),
    gradeProblemSolving: z.coerce.number().int().min(0).max(100).default(80),
    gradeCommunication: z.coerce.number().int().min(0).max(100).default(90),
    gradeRules: z.coerce.number().int().min(0).max(100).default(95),
    gradeTeamwork: z.coerce.number().int().min(0).max(100).default(90),
    gradeImprovement: z.coerce.number().int().min(0).max(100).default(85),
    gradeIdeas: z.coerce.number().int().min(0).max(100).default(85),

    gradeInWords: z.string().optional().default(''),
    workplaceFeedback: z.string().optional().default(''),
    commissionDecision: z.enum(['success', 'fail', 'revision']).default('success'),
    interviewScore: z.coerce.number().int().min(0).max(100).optional().default(90),
  }),
};
