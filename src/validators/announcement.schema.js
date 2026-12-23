import { z } from 'zod';

export const createAnnouncementSchema = {
  body: z.object({
    title: z.string().min(5).max(200),
    summary: z.string().min(10).max(600),
    body: z.string().max(10000).optional(),
    category: z.enum(['duyuru', 'haber', 'bilgilendirme', 'yonetmelik']).optional(),
    documentNo: z.string().max(60).optional(),
    publishedAt: z.coerce.date().optional(),
    isPinned: z.boolean().optional(),
    isPublished: z.boolean().optional(),
    link: z.string().max(500).optional(),
  }),
};

export const updateAnnouncementSchema = {
  body: createAnnouncementSchema.body.partial(),
  params: z.object({ id: z.string().length(24) }),
};

export const announcementIdSchema = {
  params: z.object({ id: z.string().length(24) }),
};
