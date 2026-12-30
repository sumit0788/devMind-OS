import { randomUUID } from 'crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

const claims = ({ userId, email, role, sessionId }) => ({ userId, email, role, sessionId });

/**
 * Generate short-lived Access Token (JWT)
 */
export const generateAccessToken = (payload) =>
  jwt.sign(claims(payload), env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN });

/**
 * Generate long-lived Refresh Token (JWT)
 */
export const generateRefreshToken = (payload) =>
  jwt.sign(claims(payload), env.REFRESH_TOKEN_SECRET, {
    expiresIn: env.REFRESH_TOKEN_EXPIRES_IN,
    jwtid: randomUUID(),
  });

/**
 * Verify Access Token
 */
export const verifyAccessToken = (token) => jwt.verify(token, env.JWT_SECRET);

/**
 * Verify Refresh Token
 */
export const verifyRefreshToken = (token) =>
  jwt.verify(token, env.REFRESH_TOKEN_SECRET);
