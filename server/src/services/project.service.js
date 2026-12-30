import { prisma } from '../config/database.js';
import { ApiError } from '../middleware/error.middleware.js';
import { Visibility } from '@prisma/client';

export class ProjectService {
  static async createProject(data) {
    const existing = await prisma.project.findUnique({
      where: { orgId_slug: { orgId: data.orgId, slug: data.slug } },
    });

    if (existing) {
      throw new ApiError(409, 'Project slug already exists in this organization');
    }

    const project = await prisma.project.create({
      data: {
        orgId: data.orgId,
        name: data.name,
        slug: data.slug,
        description: data.description,
        visibility: data.visibility || Visibility.PRIVATE,
        techStack: data.techStack || ['React 18', 'TypeScript'],
        framework: data.framework || 'React 18',
        language: data.language || 'TypeScript',
        repoUrl: data.repoUrl,
        deployEnv: data.deployEnv || 'AWS EKS',
      },
    });

    return project;
  }

  static async getProjectById(projectId) {
    const project = await prisma.project.findUnique({
      where: { id: projectId },
      include: { repositories: true },
    });

    if (!project) {
      throw new ApiError(404, 'Project not found');
    }

    return project;
  }

  static async listProjectsByOrg(orgId) {
    return prisma.project.findMany({
      where: { orgId },
      include: { repositories: true },
      orderBy: { createdAt: 'desc' },
    });
  }
}
