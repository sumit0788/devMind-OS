import { Request, Response, NextFunction } from 'express';
import { ApiError } from './error.middleware.js';
import { GlobalRole } from '@prisma/client';

/**
 * Authorization Middleware: Enforces Role-Based Access Control (RBAC)
 * @param allowedRoles Array of GlobalRole enum values allowed to access the endpoint
 */
export const authorizeRoles = (...allowedRoles: (GlobalRole | string)[]) => {
  return (req: Request, _res: Response, next: NextFunction) => {
    const user = req.user as any;
    if (!user) {
      return next(new ApiError(401, 'Unauthorized: User is not authenticated'));
    }

    const userRole = user.role;
    
    // Super Admins automatically bypass role checks
    if (userRole === GlobalRole.SUPER_ADMIN || userRole === 'SUPER_ADMIN') {
      return next();
    }

    if (!allowedRoles.includes(userRole)) {
      return next(new ApiError(403, `Forbidden: Role '${userRole}' does not have sufficient permissions`));
    }

    next();
  };
};
