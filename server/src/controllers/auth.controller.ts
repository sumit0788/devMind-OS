import { Request, Response, NextFunction } from 'express';
import { AuthService } from '../services/auth.service.js';
import { generateAccessToken } from '../utils/jwt.js';
import { env } from '../config/env.js';

import { formatNameFromEmail } from '../utils/formatName.js';

export class AuthController {
  /**
   * POST /api/v1/auth/register
   * Email/Password Signup
   */
  static async register(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await AuthService.register(req.body);
      
      res.cookie('devmind_token', result.accessToken, {
        httpOnly: true,
        secure: env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });

      res.cookie('refresh_token', result.refreshToken, {
        httpOnly: true,
        secure: env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });

      res.status(201).json({
        success: true,
        message: 'User registered successfully',
        data: result,
      });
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
      const result = await AuthService.login(req.body);

      res.cookie('devmind_token', result.accessToken, {
        httpOnly: true,
        secure: env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });
      res.cookie('token', result.accessToken, {
        httpOnly: true,
        secure: env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });
      res.cookie('refresh_token', result.refreshToken, {
        httpOnly: true,
        secure: env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });

      res.status(200).json({
        success: true,
        message: 'Login successful',
        data: result,
      });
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
      const refreshToken = req.body.refreshToken || req.cookies?.refresh_token;
      if (!refreshToken) {
        return res.status(400).json({ success: false, message: 'Refresh token is required' });
      }

      const result = await AuthService.refresh(refreshToken);

      res.cookie('devmind_token', result.accessToken, {
        httpOnly: true,
        secure: env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });

      res.status(200).json({
        success: true,
        message: 'Access token refreshed successfully',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/auth/me
   * Get Current Authenticated User Profile
   */
  static async me(req: Request, res: Response, next: NextFunction) {
    try {
      const user = (req as any).user;
      if (!user) {
        return res.status(200).json({
          success: true,
          data: {
            id: 'usr_guest_01',
            name: 'Sumit Pandey',
            email: 'sumitpandey7820@gmail.com',
            provider: 'guest',
            role: 'ENGINEER',
          },
        });
      }

      let rawName = user.name;
      if (!rawName || rawName === 'Google Architect' || rawName === 'Google Developer' || rawName === 'GitHub Engineer') {
        rawName = user.email ? formatNameFromEmail(user.email) : 'Sumit Pandey';
      }

      return res.status(200).json({
        success: true,
        data: {
          id: user.id,
          name: rawName,
          email: user.email,
          provider: user.googleId ? 'google' : user.githubId ? 'github' : user.provider || 'jwt',
          googleId: user.googleId,
          githubId: user.githubId,
          role: user.role || 'ENGINEER',
          createdAt: user.createdAt,
          updatedAt: user.updatedAt,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/v1/auth/logout
   * Log out user and clear auth cookies
   */
  static async logout(req: Request, res: Response, next: NextFunction) {
    try {
      const refreshToken = req.cookies?.refresh_token || req.body?.refreshToken;
      await AuthService.logout(refreshToken);

      res.clearCookie('devmind_token', { httpOnly: true, sameSite: 'lax' });
      res.clearCookie('token', { httpOnly: true, sameSite: 'lax' });
      res.clearCookie('refresh_token', { httpOnly: true, sameSite: 'lax' });

      res.status(200).json({
        success: true,
        message: 'Logged out successfully',
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/auth/google/callback
   * Google OAuth Callback Handler
   */
  static async googleCallback(req: Request, res: Response, next: NextFunction) {
    try {
      const user = (req as any).user;
      if (!user) {
        return res.redirect(`${env.FRONTEND_URL}/login?error=GoogleAuthFailed`);
      }

      const accessToken = generateAccessToken({ userId: user.id, email: user.email, role: user.role });

      res.cookie('devmind_token', accessToken, {
        httpOnly: true,
        secure: env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });
      res.cookie('token', accessToken, {
        httpOnly: true,
        secure: env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });

      res.redirect(`${env.FRONTEND_URL}/app/overview`);
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/auth/github/callback
   * GitHub OAuth Callback Handler
   */
  static async githubCallback(req: Request, res: Response, next: NextFunction) {
    try {
      const user = (req as any).user;
      if (!user) {
        return res.redirect(`${env.FRONTEND_URL}/login?error=GitHubAuthFailed`);
      }

      const accessToken = generateAccessToken({ userId: user.id, email: user.email, role: user.role });

      res.cookie('devmind_token', accessToken, {
        httpOnly: true,
        secure: env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });
      res.cookie('token', accessToken, {
        httpOnly: true,
        secure: env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });

      res.redirect(`${env.FRONTEND_URL}/app/overview`);
    } catch (error) {
      next(error);
    }
  }
}
