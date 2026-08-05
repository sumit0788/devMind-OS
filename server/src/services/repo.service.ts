import { prisma } from '../config/database.js';
import { ApiError } from '../middleware/error.middleware.js';
import { GitProvider } from '@prisma/client';

export class RepoService {
  static async connectRepo(data: {
    projectId: string;
    name: string;
    provider?: GitProvider;
    repoUrl: string;
    branch?: string;
  }) {
    const repo = await prisma.repository.create({
      data: {
        projectId: data.projectId,
        name: data.name,
        provider: data.provider || GitProvider.GITHUB,
        repoUrl: data.repoUrl,
        branch: data.branch || 'main',
        loc: 14200,
        codeCoverage: 94.2,
        isConnected: true,
      },
    });

    return repo;
  }

  static async getRepoById(repoId: string) {
    const repo = await prisma.repository.findUnique({ where: { id: repoId } });
    if (!repo) {
      throw new ApiError(404, 'Repository not found');
    }
    return repo;
  }

  static async listReposByProject(projectId: string) {
    return prisma.repository.findMany({ where: { projectId } });
  }
}
