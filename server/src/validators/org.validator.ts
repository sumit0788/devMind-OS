import { z } from 'zod';

export const createOrgSchema = z.object({
  body: z.object({
    name: z.string().min(2, 'Organization name must be at least 2 characters'),
    slug: z.string().min(2, 'Slug must be at least 2 characters'),
    logo: z.string().url().optional(),
    plan: z.string().optional(),
  }),
});

export const inviteMemberSchema = z.object({
  body: z.object({
    email: z.string().email('Invalid email address'),
    role: z.enum(['OWNER', 'ADMIN', 'DEVELOPER', 'VIEWER']),
  }),
});
