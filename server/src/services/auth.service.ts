import { randomUUID } from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { GlobalRole, Prisma } from '@prisma/client';
import type { User } from '@prisma/client';
import { prisma } from '../config/database.js';
import {
  generateAccessToken,
  generateRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
} from '../utils/jwt.js';
import type { TokenPayload } from '../utils/jwt.js';
import { ApiError } from '../middleware/error.middleware.js';
import { formatNameFromEmail } from '../utils/formatName.js';

export type OAuthProvider = 'google' | 'github';

/** Reasons a Google/GitHub sign-in can stop. The login page has a sentence for each one. */
export type OAuthErrorCode =
  | 'cancelled'
  | 'not_configured'
  | 'bad_credentials'
  | 'no_verified_email'
  | 'account_conflict'
  | 'expired'
  | 'unavailable'
  | 'failed';

export class OAuthSignInError extends Error {
  constructor(public readonly code: OAuthErrorCode, message: string) {
    super(message);
  }
}

export interface OAuthIdentity {
  provider: OAuthProvider;
  providerId: string;
  /** Only an address the provider says is verified. Undefined when there is none. */
  verifiedEmail?: string;
  name?: string;
  githubToken?: string;
}

const PROVIDER_LABEL: Record<OAuthProvider, string> = { google: 'Google', github: 'GitHub' };

/** Names earlier versions wrote when they had no real one. Replaced by the provider's name. */
const PLACEHOLDER_NAMES = new Set([
  'Google Architect',
  'Google Developer',
  'GitHub Engineer',
  'Software Architect',
  'DevMind Developer',
]);

const normaliseEmail = (email: string) => email.trim().toLowerCase();

const isUniqueViolation = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';

/** What the browser may know about an account: no password hash, no GitHub token. */
export const toPublicUser = (user: User) => ({
  id: user.id,
  name: user.name,
  email: user.email,
  provider: user.provider,
  role: user.role,
  googleConnected: Boolean(user.googleId),
  githubConnected: Boolean(user.githubId),
  createdAt: user.createdAt,
});

export class AuthService {
  /**
   * Accounts created by older versions may hold capital letters, so compare without case.
   * The exact comparison afterwards matters: the database reads `_` and `%` as wildcards here.
   */
  private static async findByEmail(email: string): Promise<User | null> {
    const wanted = normaliseEmail(email);
    const candidates = await prisma.user.findMany({ where: { email: { equals: wanted, mode: 'insensitive' } } });
    return candidates.find((user) => user.email.toLowerCase() === wanted) ?? null;
  }

  /** Starts a signed-in session. Email, Google and GitHub sign-ins all end here. */
  static async createSession(user: User) {
    const sessionId = randomUUID();
    const payload: TokenPayload = { userId: user.id, email: user.email, role: user.role, sessionId };
    const accessToken = generateAccessToken(payload);
    const refreshToken = generateRefreshToken(payload);
    const { exp } = jwt.decode(refreshToken) as { exp: number };

    await prisma.session.create({
      data: { id: sessionId, userId: user.id, refreshToken, expiresAt: new Date(exp * 1000) },
    });

    return { user: toPublicUser(user), accessToken, refreshToken };
  }

  /**
   * Register a new user with Email, Password and Name
   */
  static async register(data: { name: string; email: string; password: string }) {
    const taken = () => new ApiError(409, 'An account with this email already exists. Sign in instead.');
    if (await this.findByEmail(data.email)) throw taken();

    const password = await bcrypt.hash(data.password, 10);
    try {
      const user = await prisma.user.create({
        data: {
          name: data.name.trim(),
          email: normaliseEmail(data.email),
          password,
          role: GlobalRole.ENGINEER,
          provider: 'credentials',
          // Nobody has proved they own this address yet. See signInWithProvider.
          isVerified: false,
        },
      });
      return await this.createSession(user);
    } catch (error) {
      if (isUniqueViolation(error)) throw taken();
      throw error;
    }
  }

  /**
   * Authenticate User with Email & Password
   */
  static async login(data: { email: string; password: string }) {
    const user = await this.findByEmail(data.email);

    if (user && !user.password) {
      const providers = [user.googleId && 'Google', user.githubId && 'GitHub'].filter(Boolean);
      const label = providers.join(' or ') || (user.provider === 'github' ? 'GitHub' : 'Google');
      throw new ApiError(401, `This account has no password. Sign in with ${label}.`);
    }
    if (!user?.password || !(await bcrypt.compare(data.password, user.password))) {
      throw new ApiError(401, 'Wrong email or password.');
    }

    return this.createSession(user);
  }

  /**
   * Google / GitHub: finds the account for this identity, or creates it.
   */
  static async signInWithProvider(identity: OAuthIdentity): Promise<User> {
    const { provider, providerId, verifiedEmail, name, githubToken } = identity;
    const token = githubToken ? { githubToken } : {};
    const link = provider === 'google' ? { googleId: providerId } : { githubId: providerId };

    const known = await prisma.user.findUnique({
      where: provider === 'google' ? { googleId: providerId } : { githubId: providerId },
    });
    if (known) {
      return githubToken ? prisma.user.update({ where: { id: known.id }, data: token }) : known;
    }

    if (!verifiedEmail) {
      throw new OAuthSignInError('no_verified_email', `${PROVIDER_LABEL[provider]} returned no verified email address`);
    }

    const existing = await this.findByEmail(verifiedEmail);
    if (!existing) {
      return prisma.user.create({
        data: {
          ...link,
          ...token,
          email: normaliseEmail(verifiedEmail),
          name: name?.trim() || formatNameFromEmail(verifiedEmail),
          provider,
          isVerified: true,
        },
      });
    }

    const linkedId = provider === 'google' ? existing.googleId : existing.githubId;
    if (linkedId) {
      throw new OAuthSignInError(
        'account_conflict',
        `The account with this email is already linked to a different ${PROVIDER_LABEL[provider]} account`
      );
    }

    // Somebody could have registered this address with a password without owning it. The provider
    // has now proved who does, so that password and its sessions must not reach the account.
    const dropPassword = !existing.isVerified && existing.password !== null;
    const [user] = await prisma.$transaction([
      prisma.user.update({
        where: { id: existing.id },
        data: {
          ...link,
          ...token,
          isVerified: true,
          ...(name?.trim() && PLACEHOLDER_NAMES.has(existing.name) ? { name: name.trim() } : {}),
          ...(dropPassword ? { password: null, provider } : {}),
        },
      }),
      ...(dropPassword
        ? [prisma.session.updateMany({ where: { userId: existing.id }, data: { isRevoked: true } })]
        : []),
    ]);
    return user as User;
  }

  /**
   * The signed-in user for an access token, or null when the token is missing, invalid, expired
   * or signed out. Database failures are thrown: "cannot check" is not "signed out".
   */
  static async userFromAccessToken(token?: string): Promise<User | null> {
    if (!token) return null;
    let payload: TokenPayload;
    try {
      payload = verifyAccessToken(token);
    } catch {
      return null;
    }
    // Tokens from before sessions were tracked carry no sessionId and are no longer accepted.
    if (!payload.sessionId) return null;
    const session = await prisma.session.findUnique({ where: { id: payload.sessionId }, include: { user: true } });
    if (!session || session.isRevoked || session.expiresAt < new Date() || session.userId !== payload.userId) return null;
    return session.user;
  }

  /**
   * Issue new Access Token using valid Refresh Token
   */
  static async refresh(refreshToken: string) {
    const rejected = () => new ApiError(401, 'Your session has expired. Sign in again.');
    try {
      verifyRefreshToken(refreshToken);
    } catch {
      throw rejected();
    }

    const session = await prisma.session.findUnique({ where: { refreshToken }, include: { user: true } });
    if (!session || session.isRevoked || session.expiresAt < new Date()) throw rejected();

    const { user } = session;
    const accessToken = generateAccessToken({
      userId: user.id,
      email: user.email,
      role: user.role,
      sessionId: session.id,
    });
    return { user, accessToken };
  }

  /**
   * Revoke session on logout
   */
  static async logout(refreshToken?: string) {
    if (refreshToken) {
      await prisma.session.updateMany({ where: { refreshToken }, data: { isRevoked: true } });
    }
  }
}
