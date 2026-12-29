import passport from 'passport';
import { Strategy as JwtStrategy } from 'passport-jwt';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
import { Strategy as GithubStrategy } from 'passport-github2';
import { env } from './env.js';
import { AuthService } from '../services/auth.service.js';
import type { OAuthProvider } from '../services/auth.service.js';
import { readAccessToken } from '../utils/authCookies.js';

const isTrue = (value: unknown) => value === true || value === 'true';

export const isOAuthConfigured = (provider: OAuthProvider): boolean =>
  provider === 'google'
    ? Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET && env.GOOGLE_CALLBACK_URL)
    : Boolean(env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET && env.GITHUB_CALLBACK_URL);

export const configurePassport = () => {
  // JWT Strategy (Cookie + Bearer Header)
  passport.use(
    new JwtStrategy(
      { jwtFromRequest: (req) => readAccessToken(req) ?? null, secretOrKey: env.JWT_SECRET, passReqToCallback: true },
      async (req: any, _payload: unknown, done: any) => {
        try {
          done(null, (await AuthService.userFromAccessToken(readAccessToken(req))) || false);
        } catch (error) {
          done(error, false);
        }
      }
    )
  );

  if (isOAuthConfigured('google')) {
    passport.use(
      new GoogleStrategy(
        {
          clientID: env.GOOGLE_CLIENT_ID,
          clientSecret: env.GOOGLE_CLIENT_SECRET,
          callbackURL: env.GOOGLE_CALLBACK_URL,
        },
        async (_accessToken, _refreshToken, profile, done) => {
          try {
            const user = await AuthService.signInWithProvider({
              provider: 'google',
              providerId: profile.id,
              verifiedEmail: profile.emails?.find((email) => isTrue(email.verified))?.value,
              name: profile.displayName,
            });
            done(null, user);
          } catch (error) {
            done(error as Error);
          }
        }
      )
    );
  }

  if (isOAuthConfigured('github')) {
    const strategy: any = new GithubStrategy(
      {
        clientID: env.GITHUB_CLIENT_ID,
        clientSecret: env.GITHUB_CLIENT_SECRET,
        callbackURL: env.GITHUB_CALLBACK_URL,
        scope: ['user:email', 'read:user', 'repo'],
        // Without this the library drops GitHub's "verified" flag.
        allRawEmails: true,
      },
      async (accessToken: string, _refreshToken: string, profile: any, done: any) => {
        try {
          const verified: { value: string; primary?: boolean }[] = (profile.emails ?? []).filter((email: any) =>
            isTrue(email.verified)
          );
          const user = await AuthService.signInWithProvider({
            provider: 'github',
            providerId: String(profile.id),
            verifiedEmail: (verified.find((email) => email.primary) ?? verified[0])?.value,
            name: profile.displayName || profile.username,
            githubToken: accessToken,
          });
          done(null, user);
        } catch (error) {
          done(error);
        }
      }
    );

    // GitHub answers a refused sign-in with status 200, and the library then drops the reason.
    const requestToken = strategy._oauth2.getOAuthAccessToken.bind(strategy._oauth2);
    strategy._oauth2.getOAuthAccessToken = (code: string, params: unknown, callback: any) =>
      requestToken(code, params, (error: unknown, accessToken: string, refreshToken: string, answer: any) =>
        callback(
          error ?? (answer?.error ? { statusCode: 400, data: JSON.stringify(answer) } : null),
          accessToken,
          refreshToken,
          answer
        )
      );
    passport.use(strategy);
  }
};
