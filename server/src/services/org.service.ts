import { prisma } from '../config/database.js';
import { ApiError } from '../middleware/error.middleware.js';
import { OrgRole } from '@prisma/client';

export class OrgService {
  static async createOrg(userId: string, data: { name: string; slug: string; logo?: string; plan?: string }) {
    const existing = await prisma.organization.findUnique({ where: { slug: data.slug } });
    if (existing) {
      throw new ApiError(409, 'Organization slug already taken');
    }

    const org = await prisma.organization.create({
      data: {
        name: data.name,
        slug: data.slug,
        logo: data.logo,
        plan: data.plan || 'Enterprise OS',
        ownerId: userId,
        members: {
          create: {
            userId,
            role: OrgRole.OWNER,
            status: 'active',
          },
        },
      },
      include: {
        members: true,
      },
    });

    return org;
  }

  static async getOrgById(orgId: string) {
    const org = await prisma.organization.findUnique({
      where: { id: orgId },
      include: {
        members: { include: { user: { select: { id: true, name: true, email: true, avatar: true } } } },
        projects: true,
        teams: true,
      },
    });

    if (!org) {
      throw new ApiError(404, 'Organization not found');
    }

    return org;
  }

  static async listUserOrgs(userId: string) {
    const memberships = await prisma.teamMember.findMany({
      where: { userId },
      include: { organization: true },
    });

    return memberships.map((m) => m.organization);
  }

  static async inviteMember(orgId: string, email: string, role: OrgRole) {
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 3);

    const token = `inv_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    const invitation = await prisma.invitation.create({
      data: {
        orgId,
        email,
        role,
        token,
        expiresAt,
      },
    });

    return invitation;
  }
}
