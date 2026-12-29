import { randomUUID } from 'crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export interface TokenPayload {
  userId: string;
  email: string;
  role: string;
  /** The row in `sessions` this token belongs to. Signing out revokes it. */
  sessionId: string;
}

const claims = ({ userId, email, role, sessionId }: TokenPayload): TokenPayload => ({ userId, email, role, sessionId });

/**
 * Generate short-lived Access Token (JWT)
 */
export const generateAccessToken = (payload: TokenPayload): string =>
  jwt.sign(claims(payload), env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN as any });

/**
 * Generate long-lived Refresh Token (JWT)
 */
export const generateRefreshToken = (payload: TokenPayload): string =>
  jwt.sign(claims(payload), env.REFRESH_TOKEN_SECRET, {
    expiresIn: env.REFRESH_TOKEN_EXPIRES_IN as any,
    jwtid: randomUUID(),
  });

/**
 * Verify Access Token
 */
export const verifyAccessToken = (token: string): TokenPayload => jwt.verify(token, env.JWT_SECRET) as TokenPayload;

/**
 * Verify Refresh Token
 */
export const verifyRefreshToken = (token: string): TokenPayload =>
  jwt.verify(token, env.REFRESH_TOKEN_SECRET) as TokenPayload;
