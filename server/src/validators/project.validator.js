import { z } from 'zod';

export const createProjectSchema = z.object({
  body: z.object({
    orgId: z.string().uuid('Invalid Organization UUID'),
    name: z.string().min(2, 'Project name must be at least 2 characters'),
    slug: z.string().min(2, 'Slug must be at least 2 characters'),
    description: z.string().optional(),
    visibility: z.enum(['PUBLIC', 'INTERNAL', 'PRIVATE']).optional(),
    techStack: z.array(z.string()).optional(),
    framework: z.string().optional(),
    language: z.string().optional(),
    repoUrl: z.string().url('Invalid repository URL'),
    deployEnv: z.string().optional(),
  }),
});
