import passport from 'passport';
import { Strategy as JwtStrategy, ExtractJwt } from 'passport-jwt';
import { Strategy as GoogleStrategy } from 'passport-google-oauth20';
import { Strategy as GithubStrategy } from 'passport-github2';
import { env } from './env.js';
import { prisma } from './database.js';
import { Request } from 'express';
import { formatNameFromEmail } from '../utils/formatName.js';

// Cookie Extractor for Passport JWT Strategy
const cookieExtractor = (req: Request) => {
  let token = null;
  if (req && req.cookies) {
    token = req.cookies.devmind_token || req.cookies.token;
  }
  return token;
};

export const configurePassport = () => {
  passport.serializeUser((user: any, done) => {
    done(null, user.id);
  });

  passport.deserializeUser(async (id: string, done) => {
    try {
      const user = await prisma.user.findUnique({ where: { id } });
      done(null, user);
    } catch (error) {
      done(error, null);
    }
  });

  // JWT Strategy (Cookie + Bearer Header)
  passport.use(
    new JwtStrategy(
      {
        jwtFromRequest: ExtractJwt.fromExtractors([
          cookieExtractor,
          ExtractJwt.fromAuthHeaderAsBearerToken(),
        ]),
        secretOrKey: env.JWT_SECRET,
      },
      async (jwtPayload, done) => {
        try {
          const user = await prisma.user.findUnique({ where: { id: jwtPayload.userId || jwtPayload.id } });
          if (user) {
            return done(null, user);
          }
          return done(null, false);
        } catch (error) {
          return done(error, false);
        }
      }
    )
  );

  // Google OAuth 2.0 Strategy with Account Linking
  passport.use(
    new GoogleStrategy(
      {
        clientID: env.GOOGLE_CLIENT_ID,
        clientSecret: env.GOOGLE_CLIENT_SECRET,
        callbackURL: env.GOOGLE_CALLBACK_URL,
        scope: ['profile', 'email'],
      },
      async (_accessToken, _refreshToken, profile, done) => {
        try {
          const email = profile.emails?.[0]?.value || 'user@gmail.com';
          const profileName =
            profile.displayName ||
            `${profile.name?.givenName || ''} ${profile.name?.familyName || ''}`.trim() ||
            formatNameFromEmail(email);

          // Account Linking: Check if user exists by googleId OR by email
          let user = await prisma.user.findFirst({
            where: { OR: [{ googleId: profile.id }, { email }] },
          });

          if (user) {
            const isGenericName =
              !user.name ||
              user.name === 'Google Architect' ||
              user.name === 'Google Developer' ||
              user.name === 'Software Architect' ||
              user.name === 'DevMind Developer';

            user = await prisma.user.update({
              where: { id: user.id },
              data: {
                googleId: profile.id,
                name: isGenericName ? profileName : user.name,
                provider: 'google',
                isVerified: true,
              },
            });
          } else {
            user = await prisma.user.create({
              data: {
                email,
                name: profileName,
                googleId: profile.id,
                provider: 'google',
                isVerified: true,
              },
            });
          }

          return done(null, user);
        } catch (error) {
          return done(error, false);
        }
      }
    )
  );

  // GitHub OAuth Strategy with Account Linking & Token Preservation
  passport.use(
    new GithubStrategy(
      {
        clientID: env.GITHUB_CLIENT_ID,
        clientSecret: env.GITHUB_CLIENT_SECRET,
        callbackURL: env.GITHUB_CALLBACK_URL,
        scope: ['user:email', 'read:user', 'repo'],
      },
      async (accessToken: string, _refreshToken: string, profile: any, done: any) => {
        try {
          const email = profile.emails?.[0]?.value || `${profile.username}@github.devmind.os`;
          const profileName = profile.displayName || profile.username || formatNameFromEmail(email);

          // Account Linking: Check if user exists by githubId OR by email
          let user = await prisma.user.findFirst({
            where: { OR: [{ githubId: profile.id }, { email }] },
          });

          if (user) {
            const isGenericName =
              !user.name ||
              user.name === 'GitHub Engineer' ||
              user.name === 'Google Architect' ||
              user.name === 'DevMind Developer';

            user = await prisma.user.update({
              where: { id: user.id },
              data: {
                githubId: profile.id,
                githubToken: accessToken,
                name: isGenericName ? profileName : user.name,
                provider: 'github',
                isVerified: true,
              },
            });
          } else {
            user = await prisma.user.create({
              data: {
                email,
                name: profileName,
                githubId: profile.id,
                githubToken: accessToken,
                provider: 'github',
                isVerified: true,
              },
            });
          }

          return done(null, user);
        } catch (error) {
          return done(error, false);
        }
      }
    )
  );
};
