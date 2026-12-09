import { z } from 'zod';

export const noteMetadataSchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters.').max(160),
  description: z
    .string()
    .trim()
    .min(10, 'Description must be at least 10 characters.')
    .max(2000),
  course: z.string().trim().min(2, 'Course is required.').max(80),
  semester: z.string().trim().min(1, 'Semester is required.').max(30),
  subject: z.string().trim().min(2, 'Subject is required.').max(120),
  unit: z.string().trim().min(1, 'Unit is required.').max(60),
});

export const createNoteSchema = noteMetadataSchema.extend({
  storagePath: z.string().trim().min(5).max(128).regex(/^[a-zA-Z0-9_.\-]+$/),
  originalFileName: z.string().trim().min(1).max(200),
  fileSize: z.number().int().positive(),
  fileSha256: z.string().length(64),
});

export const updateNoteSchema = noteMetadataSchema.partial().refine(
  (obj) => Object.keys(obj).length > 0,
  { message: 'At least one field must be provided to update.' }
);

export const rejectNoteSchema = z.object({
  rejectionReason: z
    .string()
    .trim()
    .min(5, 'Rejection reason must be at least 5 characters.')
    .max(500),
});

export const createReportSchema = z.object({
  reason: z.string().trim().min(3, 'Report reason is required.').max(120),
  details: z.string().trim().max(1000).optional(),
});

export const updateReportStatusSchema = z.object({
  status: z.enum(['RESOLVED', 'DISMISSED']),
});
