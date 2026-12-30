import { AuthService } from '../services/auth.service.js';
import { readAccessToken } from '../utils/authCookies.js';
import { logger } from '../utils/logger.js';
import { ApiError } from './error.middleware.js';

/**
 * Authentication Middleware: requires a signed-in user (Access JWT from cookie or Authorization header)
 */
export const authenticateJwt = async (req, _res, next) => {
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
export const optionalAuthenticateJwt = async (req, _res, next) => {
  try {
    const user = await AuthService.userFromAccessToken(readAccessToken(req));
    if (user) req.user = user;
  } catch (error) {
    logger.warn(`[Auth] Could not check the session, continuing signed out: ${error.message}`);
  }
  next();
};
