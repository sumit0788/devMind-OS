import type { CookieOptions, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

const ACCESS_COOKIE = 'devmind_token';
const REFRESH_COOKIE = 'refresh_token';
/** Name used by earlier versions for a second copy of the access token. Only cleared now. */
const LEGACY_ACCESS_COOKIE = 'token';

const isProduction = env.NODE_ENV === 'production';

/**
 * In production the website and this API can be on different domains, and browsers only send a
 * cookie across domains when it is `SameSite=None; Secure`. Locally `lax` is enough.
 */
const baseOptions: CookieOptions = {
  httpOnly: true,
  secure: isProduction,
  sameSite: isProduction ? 'none' : 'lax',
};

/** The cookie lives exactly as long as the token inside it. */
const expiryOf = (token: string): Date | undefined => {
  const exp = (jwt.decode(token) as { exp?: number } | null)?.exp;
  return exp ? new Date(exp * 1000) : undefined;
};

export const setAuthCookies = (res: Response, tokens: { accessToken: string; refreshToken?: string }) => {
  res.cookie(ACCESS_COOKIE, tokens.accessToken, { ...baseOptions, expires: expiryOf(tokens.accessToken) });
  if (tokens.refreshToken) {
    res.cookie(REFRESH_COOKIE, tokens.refreshToken, { ...baseOptions, expires: expiryOf(tokens.refreshToken) });
  }
};

export const clearAuthCookies = (res: Response) => {
  for (const name of [ACCESS_COOKIE, REFRESH_COOKIE, LEGACY_ACCESS_COOKIE]) {
    res.clearCookie(name, baseOptions);
  }
};

export const readAccessToken = (req: Request): string | undefined => {
  if (req.cookies?.[ACCESS_COOKIE]) return req.cookies[ACCESS_COOKIE];
  const header = req.headers.authorization;
  return header?.startsWith('Bearer ') ? header.slice('Bearer '.length) : undefined;
};

export const readRefreshToken = (req: Request): string | undefined =>
  req.cookies?.[REFRESH_COOKIE] || req.body?.refreshToken || undefined;
