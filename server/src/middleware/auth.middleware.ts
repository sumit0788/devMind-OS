import { Request, Response, NextFunction } from 'express';
import { AuthService } from '../services/auth.service.js';
import { readAccessToken } from '../utils/authCookies.js';
import { logger } from '../utils/logger.js';
import { ApiError } from './error.middleware.js';

// Extend Express Request interface globally
declare global {
  namespace Express {
    interface User {
      id: string;
      email: string;
      name: string;
      provider: string;
      googleId?: string | null;
      githubId?: string | null;
      githubToken?: string | null;
      role: string;
      createdAt?: Date;
      updatedAt?: Date;
    }
  }
}

/**
 * Authentication Middleware: requires a signed-in user (Access JWT from cookie or Authorization header)
 */
export const authenticateJwt = async (req: Request, _res: Response, next: NextFunction) => {
  try {
    const user = req.user ?? (await AuthService.userFromAccessToken(readAccessToken(req)));
    if (!user) return next(new ApiError(401, 'Sign in to continue.'));
    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
};

/**
 * Sets req.user when somebody is signed in. Everybody else continues without an identity.
 */
export const optionalAuthenticateJwt = async (req: Request, _res: Response, next: NextFunction) => {
  try {
    const user = await AuthService.userFromAccessToken(readAccessToken(req));
    if (user) req.user = user;
  } catch (error: any) {
    logger.warn(`[Auth] Could not check the session, continuing signed out: ${error.message}`);
  }
  next();
};
