import { Request, Response, NextFunction } from 'express';
import { verifyAccessToken } from '../utils/jwt.js';
import { ApiError } from './error.middleware.js';
import { prisma } from '../config/database.js';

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
 * Authentication Middleware: Verifies Access JWT from cookies or Authorization header
 */
export const authenticateJwt = async (req: Request, _res: Response, next: NextFunction) => {
  let token: string | undefined = undefined;

  // Extract from HTTP-only Cookie
  if (req.cookies && (req.cookies.devmind_token || req.cookies.token)) {
    token = req.cookies.devmind_token || req.cookies.token;
  }
  // Extract from Authorization Bearer Header
  else if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    return next(new ApiError(401, 'Unauthorized: Access token is missing'));
  }

  try {
    const payload = verifyAccessToken(token);
    const userId = payload.userId;

    let dbUser: any = null;

    try {
      dbUser = await prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          email: true,
          name: true,
          provider: true,
          googleId: true,
          githubId: true,
          githubToken: true,
          role: true,
          createdAt: true,
          updatedAt: true,
        },
      });
    } catch (_dbErr) {
      // Resilient fallback mode if local PostgreSQL DB connection is offline
      dbUser = {
        id: userId,
        email: payload.email || 'developer@devmind.os',
        name: 'Software Architect',
        provider: 'google',
        role: payload.role || 'ENGINEER',
        createdAt: new Date(),
        updatedAt: new Date(),
      };
    }

    if (!dbUser) {
      return next(new ApiError(401, 'Unauthorized: User account no longer exists'));
    }

    req.user = dbUser;
    next();
  } catch (error) {
    return next(new ApiError(401, 'Unauthorized: Invalid or expired access token'));
  }
};

export const optionalAuthenticateJwt = async (req: Request, _res: Response, next: NextFunction) => {
  let token: string | undefined = undefined;

  if (req.cookies && (req.cookies.devmind_token || req.cookies.token)) {
    token = req.cookies.devmind_token || req.cookies.token;
  } else if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    return next();
  }

  try {
    const payload = verifyAccessToken(token);
    const userId = payload.userId;

    const dbUser: any = await prisma.user.findUnique({
      where: { id: userId },
    }).catch(() => null);

    if (dbUser) {
      req.user = dbUser;
    }
  } catch (error) {
    // Ignore token errors for optional auth
  }
  next();
};
