import { z } from 'zod';

export const registerSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, 'Full name must be at least 2 characters.')
      .max(100, 'Full name must be under 100 characters.'),
    email: z
      .string()
      .trim()
      .email('Please provide a valid university email address.')
      .max(150)
      .transform((v) => v.toLowerCase()),
    studentId: z
      .string()
      .trim()
      .regex(/^[a-zA-Z0-9_\-]{3,40}$/, 'Student ID must be 3–40 alphanumeric characters.')
      .transform((v) => v.toUpperCase()),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters long.')
      .max(128)
      .refine((v) => /[A-Za-z]/.test(v) && /[0-9]/.test(v), {
        message: 'Password must contain at least one letter and one number.',
      }),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Password and Confirm Password do not match.',
    path: ['confirmPassword'],
  });

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .email('Valid email is required.')
    .transform((v) => v.toLowerCase()),
  password: z.string().min(1, 'Password is required.'),
});

export const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  studentId: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9_\-]{3,40}$/, 'Student ID must be 3–40 alphanumeric characters.')
    .transform((v) => v.toUpperCase()),
});

export const updateRoleSchema = z.object({
  role: z.enum(['STUDENT', 'REVIEWER', 'ADMIN']),
});
