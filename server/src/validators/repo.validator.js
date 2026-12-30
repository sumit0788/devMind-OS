import { z } from 'zod';

export const connectRepoSchema = z.object({
  body: z.object({
    projectId: z.string().uuid('Invalid Project UUID'),
    name: z.string().min(2, 'Repository name must be at least 2 characters'),
    provider: z.enum(['GITHUB', 'GITLAB', 'BITBUCKET', 'ZIP_ARCHIVE']).optional(),
    repoUrl: z.string().url('Invalid repository URL'),
    branch: z.string().optional(),
  }),
});
