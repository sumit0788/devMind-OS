import fs from 'fs';
import os from 'os';
import path from 'path';

/**
 * A small full-stack application. Every scenario edits one of these files and states by hand what must be affected.
 * `legacy/*` and the unused siblings are decoys: they share names or folders with the changed code but never use it.
 */
export const FIXTURE: Record<string, string> = {
  'package.json': '{ "name": "fixture", "scripts": { "test": "vitest" } }',
  'prisma/schema.prisma': `model User {
  id       String @id
  email    String @unique
  name     String
  password String
  posts    Post[]
}

model Post {
  id     String @id
  title  String
  author User   @relation(fields: [userId], references: [id])
  userId String
}
`,
  'server/config/env.ts': `export const env = {
  PORT: 3000,
  JWT_SECRET: 'dev-secret',
  LOG_LEVEL: 'info',
};
`,
  'server/db.ts': `import { PrismaClient } from '@prisma/client';

export const prisma = new PrismaClient();
`,
  'server/utils/jwt.ts': `import { env } from '../config/env';

export function signToken(userId: string): string {
  return userId + '.' + env.JWT_SECRET;
}

export function verifyToken(token: string): string | null {
  const [userId, secret] = token.split('.');
  return secret === env.JWT_SECRET ? userId : null;
}
`,
  'server/utils/format.ts': `export function formatName(name: string): string {
  return name.trim();
}
`,
  'server/services/user.service.ts': `import { prisma } from '../db';

export async function findUserByEmail(email: string) {
  return prisma.user.findUnique({ where: { email } });
}

export async function listUsers() {
  return prisma.user.findMany({ select: { id: true, name: true } });
}
`,
  'server/services/auth.service.ts': `import { findUserByEmail } from './user.service';
import { signToken } from '../utils/jwt';

export class AuthService {
  static async login(email: string, password: string) {
    const user = await findUserByEmail(email);
    if (!user || user.password !== password) {
      throw new Error('Invalid credentials');
    }
    return { token: signToken(user.id), userName: user.name };
  }

  static logout(userId: string): boolean {
    return userId.length > 0;
  }
}
`,
  'server/services/post.service.ts': `import { prisma } from '../db';

export async function createPost(userId: string, title: string) {
  return prisma.post.create({ data: { title, userId } });
}
`,
  'server/controllers/auth.controller.ts': `import type { Request, Response } from 'express';
import { AuthService } from '../services/auth.service';

export async function loginHandler(req: Request, res: Response) {
  const result = await AuthService.login(req.body.email, req.body.password);
  res.json({ token: result.token, userName: result.userName });
}

export function logoutHandler(req: Request, res: Response) {
  res.json({ ok: AuthService.logout(req.body.userId) });
}
`,
  'server/controllers/user.controller.ts': `import type { Request, Response } from 'express';
import { listUsers } from '../services/user.service';

export async function listUsersHandler(_req: Request, res: Response) {
  res.json({ users: await listUsers() });
}
`,
  'server/middleware/requireAuth.ts': `import type { Request, Response, NextFunction } from 'express';
import { verifyToken } from '../utils/jwt';

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!verifyToken(String(req.headers.authorization))) {
    return res.status(401).end();
  }
  next();
}
`,
  'server/routes/auth.routes.ts': `import { Router } from 'express';
import { loginHandler, logoutHandler } from '../controllers/auth.controller';

const router = Router();
router.post('/login', loginHandler);
router.post('/logout', logoutHandler);
export default router;
`,
  'server/routes/user.routes.ts': `import { Router } from 'express';
import { requireAuth } from '../middleware/requireAuth';
import { listUsersHandler } from '../controllers/user.controller';

const router = Router();
router.get('/', requireAuth, listUsersHandler);
export default router;
`,
  'server/app.ts': `import express from 'express';
import { env } from './config/env';
import authRoutes from './routes/auth.routes';
import userRoutes from './routes/user.routes';

export const app = express();
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);

export function start() {
  app.listen(env.PORT);
}
`,
  // Decoy: same function name as AuthService.login, no relationship to it.
  'server/legacy/login.ts': `export function login(email: string): string {
  return email.toLowerCase();
}
`,
  'server/legacy/runLegacy.ts': `import { login } from './login';

export function runLegacy() {
  return login('A@B.C');
}
`,
  'web/api/client.ts': `const BASE_URL = 'http://localhost:3000/api';

export async function request(path: string, options: { method?: string; body?: string } = {}) {
  const response = await fetch(\`\${BASE_URL}\${path}\`, { headers: { Accept: 'application/json' }, ...options });
  return response.json();
}
`,
  'web/api/auth.api.ts': `import { request } from './client';

export async function loginRequest(email: string, password: string) {
  const data = await request('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });
  return data.token;
}

export async function logoutRequest(userId: string) {
  const data = await request('/auth/logout', { method: 'POST', body: JSON.stringify({ userId }) });
  return data.ok;
}
`,
  'web/api/user.api.ts': `import { request } from './client';

export async function fetchUsers() {
  const data = await request('/users');
  return data.users;
}
`,
  'web/hooks/useLogin.ts': `import { useState } from 'react';
import { loginRequest } from '../api/auth.api';

export function useLogin() {
  const [token, setToken] = useState<string | null>(null);
  const submit = async (email: string, password: string) => {
    setToken(await loginRequest(email, password));
  };
  return { token, submit };
}
`,
  'web/components/LoginForm.tsx': `import React from 'react';
import { useLogin } from '../hooks/useLogin';

export function LoginForm() {
  const { token, submit } = useLogin();
  return <button onClick={() => submit('a', 'b')}>{token ? 'Welcome' : 'Log in'}</button>;
}
`,
  'web/components/UserList.tsx': `import React, { useEffect, useState } from 'react';
import { fetchUsers } from '../api/user.api';

export function UserList() {
  const [users, setUsers] = useState<{ id: string; name: string }[]>([]);
  useEffect(() => {
    fetchUsers().then(setUsers);
  }, []);
  return <ul>{users.map((user) => <li key={user.id}>{user.name}</li>)}</ul>;
}
`,
  'tests/auth.service.test.ts': `import { describe, expect, it } from 'vitest';
import { AuthService } from '../server/services/auth.service';

describe('AuthService', () => {
  it('logs in', async () => {
    expect((await AuthService.login('a@b.c', 'pw')).token).toBeTruthy();
  });

  it('logs out', () => {
    expect(AuthService.logout('u1')).toBe(true);
  });
});
`,
  'tests/auth.routes.test.ts': `import request from 'supertest';
import { it, expect } from 'vitest';
import { app } from '../server/app';

it('POST login returns a token', async () => {
  const response = await request(app).post('/api/auth/login').send({ email: 'a@b.c', password: 'pw' });
  expect(response.body.token).toBeTruthy();
});
`,
  'tests/format.test.ts': `import { it, expect } from 'vitest';
import { formatName } from '../server/utils/format';

it('trims names', () => {
  expect(formatName(' a ')).toBe('a');
});
`,
};

export function createRepository(files: Record<string, string> = FIXTURE): string {
  const root = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'devmind-impact-')));
  for (const [file, content] of Object.entries(files)) writeFile(root, file, content);
  return root;
}

export function writeFile(root: string, file: string, content: string) {
  const absolute = path.join(root, file);
  fs.mkdirSync(path.dirname(absolute), { recursive: true });
  fs.writeFileSync(absolute, content, 'utf-8');
}

/** Replaces exactly one occurrence, so a scenario fails loudly when the fixture drifts. */
export function edit(source: string, from: string, to: string): string {
  if (source.split(from).length !== 2) throw new Error(`Expected exactly one occurrence of: ${from}`);
  return source.replace(from, () => to);
}
