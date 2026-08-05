import { Request, Response, NextFunction } from 'express';
import { ApiError } from './error.middleware.js';
import { prisma } from '../config/database.js';
import { OrgRole } from '@prisma/client';

export const requireOrgRole = (allowedRoles: OrgRole[]) => {
  return async (req: Request, _res: Response, next: NextFunction) => {
    try {
      const user = (req as any).user;
      const userId = user?.userId || user?.id;
      const orgId = (req.params.orgId || req.body.orgId || req.query.orgId) as string;

      if (!userId) {
        return next(new ApiError(401, 'Unauthorized'));
      }

      if (!orgId) {
        return next(new ApiError(400, 'Bad Request: Organization ID is required for RBAC evaluation'));
      }

      const membership = await prisma.teamMember.findUnique({
        where: {
          orgId_userId: {
            orgId,
            userId,
          },
        },
      });

      if (!membership) {
        return next(new ApiError(403, 'Forbidden: You are not a member of this organization'));
      }

      if (!allowedRoles.includes(membership.role)) {
        return next(
          new ApiError(
            403,
            `Forbidden: Insufficient privileges. Required roles: [${allowedRoles.join(', ')}], actual: ${membership.role}`
          )
        );
      }

      next();
    } catch (error) {
      next(error);
    }
  };
};
