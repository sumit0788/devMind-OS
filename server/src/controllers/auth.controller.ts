import { randomBytes } from 'crypto';
import { Request, Response, NextFunction } from 'express';
import passport from 'passport';
import { AuthService, OAuthSignInError, toPublicUser } from '../services/auth.service.js';
import type { OAuthErrorCode, OAuthProvider } from '../services/auth.service.js';
import { isOAuthConfigured } from '../config/passport.js';
import { clearAuthCookies, readAccessToken, readRefreshToken, setAuthCookies } from '../utils/authCookies.js';
import { ApiError, isDatabaseUnavailable } from '../middleware/error.middleware.js';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

const OAUTH_STATE_COOKIE = 'oauth_state';
/** Always `lax`: Google and GitHub send the browser back with a normal page navigation. */
const stateCookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
};

const OAUTH_OPTIONS: Record<OAuthProvider, Record<string, unknown>> = {
  google: { scope: ['profile', 'email'], prompt: 'select_account' },
  github: { scope: ['user:email', 'read:user', 'repo'] },
};

const frontendUrl = (path: string) => `${env.FRONTEND_URL.replace(/\/+$/, '')}${path}`;

const redirectWithError = (res: Response, provider: OAuthProvider, code: OAuthErrorCode, reason: string) => {
  logger.warn(`[Auth] ${provider} sign-in failed (${code}): ${reason}`);
  res.redirect(frontendUrl(`/login?error=${code}&provider=${provider}`));
};

/** What the provider itself answered, e.g. `invalid_client: The provided client secret is invalid.` */
const describeOAuthFailure = (cause: any): string => {
  const answer = cause?.oauthError?.data ?? cause?.oauthError?.message;
  return [cause?.code, cause?.message || String(cause), answer].filter(Boolean).join(': ');
};

const failureCode = (cause: unknown): OAuthErrorCode => {
  if (cause instanceof OAuthSignInError) return cause.code;
  if (isDatabaseUnavailable(cause)) return 'unavailable';
  // Google and GitHub use different names for "this client ID and secret are not valid".
  if (/invalid_client|incorrect_client_credentials/.test(describeOAuthFailure(cause))) return 'bad_credentials';
  return 'failed';
};

export class AuthController {
  /**
   * POST /api/v1/auth/register
   * Email/Password Signup
   */
  static async register(req: Request, res: Response, next: NextFunction) {
    try {
      const session = await AuthService.register(req.body);
      setAuthCookies(res, session);
      res.status(201).json({ success: true, message: 'Account created', data: session.user });
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/v1/auth/login
   * Email/Password Login
   */
  static async login(req: Request, res: Response, next: NextFunction) {
    try {
      const session = await AuthService.login(req.body);
      setAuthCookies(res, session);
      res.status(200).json({ success: true, message: 'Login successful', data: session.user });
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/v1/auth/refresh
   * Issue new Access Token from Refresh Token
   */
  static async refresh(req: Request, res: Response, next: NextFunction) {
    try {
      const refreshToken = readRefreshToken(req);
      if (!refreshToken) throw new ApiError(401, 'You are not signed in.');
      const { user, accessToken } = await AuthService.refresh(refreshToken);
      setAuthCookies(res, { accessToken });
      res.status(200).json({ success: true, message: 'Session renewed', data: toPublicUser(user) });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/auth/me
   * The signed-in account, or `data: null` when nobody is signed in.
   */
  static async me(req: Request, res: Response, next: NextFunction) {
    try {
      const accessToken = readAccessToken(req);
      const refreshToken = readRefreshToken(req);
      let user = await AuthService.userFromAccessToken(accessToken);

      if (!user && refreshToken) {
        try {
          const renewed = await AuthService.refresh(refreshToken);
          setAuthCookies(res, { accessToken: renewed.accessToken });
          user = renewed.user;
        } catch (error) {
          if (!(error instanceof ApiError)) throw error;
        }
      }
      if (!user && (accessToken || refreshToken)) clearAuthCookies(res);

      res.status(200).json({ success: true, data: user ? toPublicUser(user) : null });
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/v1/auth/logout
   * Log out user and clear auth cookies
   */
  static async logout(req: Request, res: Response, next: NextFunction) {
    // Cleared first, so this browser is signed out even if the database cannot be reached.
    clearAuthCookies(res);
    try {
      await AuthService.logout(readRefreshToken(req));
      res.status(200).json({ success: true, message: 'Logged out successfully' });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /auth/google and /auth/github
   * Sends the browser to the provider, with a one-time value it has to bring back.
   */
  static startOAuth(provider: OAuthProvider) {
    return (req: Request, res: Response, next: NextFunction) => {
      if (!isOAuthConfigured(provider)) {
        return redirectWithError(res, provider, 'not_configured', 'client ID, secret or callback URL is missing in .env');
      }
      const state = `${provider}.${randomBytes(24).toString('hex')}`;
      res.cookie(OAUTH_STATE_COOKIE, state, { ...stateCookieOptions, maxAge: 10 * 60 * 1000 });
      passport.authenticate(provider, { ...OAUTH_OPTIONS[provider], session: false, state })(req, res, next);
    };
  }

  /**
   * GET /auth/google/callback and /auth/github/callback
   * Signs in the account the provider confirmed. Anything else goes back to the login page with
   * a reason and without a session.
   */
  static finishOAuth(provider: OAuthProvider) {
    return (req: Request, res: Response, next: NextFunction) => {
      const expectedState = req.cookies?.[OAUTH_STATE_COOKIE];
      res.clearCookie(OAUTH_STATE_COOKIE, stateCookieOptions);

      if (!isOAuthConfigured(provider)) {
        return redirectWithError(res, provider, 'not_configured', 'client ID, secret or callback URL is missing in .env');
      }
      if (req.query.error) {
        const code = req.query.error === 'access_denied' ? 'cancelled' : 'failed';
        return redirectWithError(res, provider, code, String(req.query.error));
      }
      if (!expectedState || expectedState !== req.query.state) {
        return redirectWithError(res, provider, 'expired', 'the state value is missing or does not match');
      }

      passport.authenticate(provider, { session: false }, async (error: unknown, user: any) => {
        try {
          if (error) throw error;
          if (!user) throw new Error('the provider confirmed no user');
          setAuthCookies(res, await AuthService.createSession(user));
          res.redirect(frontendUrl('/app/overview'));
        } catch (cause: any) {
          redirectWithError(res, provider, failureCode(cause), describeOAuthFailure(cause));
        }
      })(req, res, next);
    };
  }
}
