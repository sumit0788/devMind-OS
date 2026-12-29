import assert from 'assert';
import fs from 'fs';
import http from 'http';
import os from 'os';
import path from 'path';
import type { AddressInfo } from 'net';
import express from 'express';
import cookieParser from 'cookie-parser';
import jwt from 'jsonwebtoken';
import passport from 'passport';

/**
 * Runs the real sign-in code against an empty database and a stand-in for Google and GitHub.
 * It creates and deletes accounts, so it only ever uses TEST_DATABASE_URL, never DATABASE_URL.
 */
if (!process.env.TEST_DATABASE_URL) {
  console.error('Set TEST_DATABASE_URL to an empty PostgreSQL database that may be overwritten.');
  process.exit(1);
}
Object.assign(process.env, {
  DATABASE_URL: process.env.TEST_DATABASE_URL,
  NODE_ENV: 'test',
  JWT_SECRET: 'test-access-secret',
  JWT_EXPIRES_IN: '15m',
  REFRESH_TOKEN_SECRET: 'test-refresh-secret',
  REFRESH_TOKEN_EXPIRES_IN: '7d',
  FRONTEND_URL: 'http://web.test/',
  GOOGLE_CLIENT_ID: 'google-id',
  GOOGLE_CLIENT_SECRET: 'google-secret',
  GOOGLE_CALLBACK_URL: 'http://api.test/auth/google/callback',
  GITHUB_CLIENT_ID: 'github-id',
  GITHUB_CLIENT_SECRET: 'github-secret',
  GITHUB_CALLBACK_URL: 'http://api.test/auth/github/callback',
});

// The server keeps its working files (sample project, opened projects) below the current folder.
const workingDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'devmind-auth-'));
process.chdir(workingDirectory);

const { env } = await import('../config/env.js');
const { prisma } = await import('../config/database.js');
const { configurePassport } = await import('../config/passport.js');
const { errorHandler } = await import('../middleware/error.middleware.js');
const { default: authRoutes } = await import('../routes/auth.routes.js');
const { default: apiRoutes } = await import('../routes/index.js');

const listen = async (handler: http.RequestListener) => {
  const server = http.createServer(handler);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  return { server, url: `http://127.0.0.1:${(server.address() as AddressInfo).port}` };
};

// What the stand-in provider answers next.
let provider: { tokenStatus: number; tokenError?: string; profile: unknown; emails?: unknown } = { tokenStatus: 200, profile: {} };
const fake = await listen((req, res) => {
  res.setHeader('Content-Type', 'application/json');
  if (req.url!.startsWith('/token')) {
    res.statusCode = provider.tokenStatus;
    res.end(JSON.stringify(!provider.tokenError ? { access_token: 'provider-token', token_type: 'bearer' } : { error: provider.tokenError }));
  } else {
    res.end(JSON.stringify(req.url!.startsWith('/emails') ? provider.emails : provider.profile));
  }
});

configurePassport();
for (const name of ['google', 'github']) {
  const strategy = (passport as any)._strategy(name);
  strategy._oauth2._accessTokenUrl = `${fake.url}/token`;
  strategy._userProfileURL = `${fake.url}/profile`;
  strategy._userEmailURL = `${fake.url}/emails`;
}

const app = express();
app.use(cookieParser(), express.json(), passport.initialize());
app.use('/auth', authRoutes);
app.use('/', apiRoutes);
app.use(errorHandler);
const api = await listen(app);

/** A browser: keeps cookies and never follows redirects. */
class Browser {
  cookies = new Map<string, string>();
  async request(method: string, path: string, body?: unknown) {
    const response = await fetch(api.url + path, {
      method,
      redirect: 'manual',
      headers: {
        'Content-Type': 'application/json',
        Cookie: [...this.cookies].map(([name, value]) => `${name}=${value}`).join('; '),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    for (const line of response.headers.getSetCookie()) {
      const [, name, value] = /^([^=]+)=([^;]*)/.exec(line)!;
      const expires = /Expires=([^;]+)/i.exec(line);
      if (!value || (expires && new Date(expires[1]) <= new Date())) this.cookies.delete(name);
      else this.cookies.set(name, value);
    }
    const text = await response.text();
    return {
      status: response.status,
      location: response.headers.get('location') ?? '',
      setCookie: response.headers.getSetCookie(),
      json: text.startsWith('{') ? JSON.parse(text) : null,
    };
  }
  me = async () => (await this.request('GET', '/auth/me')).json.data;
  async oauth(name: 'google' | 'github') {
    const start = await this.request('GET', `/auth/${name}`);
    const state = new URL(start.location).searchParams.get('state')!;
    return this.request('GET', `/auth/${name}/callback?code=abc&state=${encodeURIComponent(state)}`);
  }
  get signedIn() {
    return this.cookies.has('devmind_token') || this.cookies.has('refresh_token');
  }
}

const google = (id: string, email: string | undefined, verified = true, name = 'Ada Byron') => {
  provider = { tokenStatus: 200, profile: { sub: id, name, email, email_verified: verified } };
};
const github = (id: number, emails: unknown[]) => {
  provider = { tokenStatus: 200, profile: { id, login: 'adab', name: null }, emails };
};
const failsWith = (browser: Browser, result: { location: string }, code: string, name: string) => {
  assert.strictEqual(result.location, `http://web.test/login?error=${code}&provider=${name}`);
  assert.ok(!browser.signedIn, 'a failed sign-in must not leave session cookies');
};
const ada = { name: 'Ada', email: 'Ada@Example.test', password: 'correct horse' };

const tests: [string, () => Promise<void>][] = [
  ['nobody is signed in: no made-up user', async () => {
    assert.strictEqual(await new Browser().me(), null);
    assert.strictEqual((await new Browser().request('GET', '/users/me')).status, 401);
  }],
  ['register creates an account, signs in with a JWT and leaks no secret', async () => {
    const browser = new Browser();
    const result = await browser.request('POST', '/auth/register', ada);
    assert.strictEqual(result.status, 201);
    assert.strictEqual(result.json.data.email, 'ada@example.test');
    assert.ok(!/password|token/i.test(JSON.stringify(result.json)));
    assert.ok(result.setCookie.every((cookie) => /HttpOnly/i.test(cookie)));
    const claims = jwt.verify(browser.cookies.get('devmind_token')!, 'test-access-secret') as any;
    assert.strictEqual(claims.userId, result.json.data.id);
    assert.strictEqual((await browser.me()).email, 'ada@example.test');
    assert.strictEqual((await browser.request('GET', '/users/me')).status, 200);
    assert.notStrictEqual((await prisma.user.findFirstOrThrow()).password, ada.password);
  }],
  ['the same email cannot register twice, whatever its case', async () => {
    await new Browser().request('POST', '/auth/register', ada);
    const second = await new Browser().request('POST', '/auth/register', { ...ada, email: 'ADA@example.TEST' });
    assert.strictEqual(second.status, 409);
    assert.match(second.json.message, /already exists/);
  }],
  ['two registrations at the same moment create one account', async () => {
    const results = await Promise.all([1, 2].map(() => new Browser().request('POST', '/auth/register', ada)));
    assert.deepStrictEqual(results.map((result) => result.status).sort(), [201, 409]);
  }],
  ['a short password is refused with a readable reason', async () => {
    const result = await new Browser().request('POST', '/auth/register', { ...ada, password: 'short' });
    assert.strictEqual(result.status, 400);
    assert.match(result.json.errors[0].message, /at least 8/);
  }],
  ['login: right password works, wrong password and unknown email fail the same way', async () => {
    await new Browser().request('POST', '/auth/register', ada);
    assert.strictEqual((await new Browser().request('POST', '/auth/login', ada)).status, 200);
    const wrong = new Browser();
    const wrongPassword = await wrong.request('POST', '/auth/login', { ...ada, password: 'nope nope' });
    const unknown = await wrong.request('POST', '/auth/login', { ...ada, email: 'nobody@example.test' });
    assert.deepStrictEqual([wrongPassword.status, unknown.status], [401, 401]);
    assert.strictEqual(wrongPassword.json.message, unknown.json.message);
    assert.ok(!wrong.signedIn);
  }],
  ['an underscore in an email is not a wildcard', async () => {
    await new Browser().request('POST', '/auth/register', { ...ada, email: 'aXb@example.test' });
    assert.strictEqual((await new Browser().request('POST', '/auth/login', { ...ada, email: 'a_b@example.test' })).status, 401);
    assert.strictEqual((await new Browser().request('POST', '/auth/register', { ...ada, email: 'a_b@example.test' })).status, 201);
  }],
  ['several logins in the same second all work', async () => {
    await new Browser().request('POST', '/auth/register', ada);
    const results = await Promise.all([1, 2, 3].map(() => new Browser().request('POST', '/auth/login', ada)));
    assert.deepStrictEqual(results.map((result) => result.status), [200, 200, 200]);
  }],
  ['signing out ends the session on the server too', async () => {
    const browser = new Browser();
    await browser.request('POST', '/auth/register', ada);
    const stolen = new Browser();
    stolen.cookies = new Map(browser.cookies);
    await browser.request('POST', '/auth/logout');
    assert.ok(!browser.signedIn);
    assert.strictEqual(await stolen.me(), null);
  }],
  ['an expired access token is renewed from the refresh token', async () => {
    const browser = new Browser();
    await browser.request('POST', '/auth/register', ada);
    browser.cookies.delete('devmind_token');
    assert.strictEqual((await browser.me()).email, 'ada@example.test');
    assert.ok(browser.cookies.has('devmind_token'));
    assert.strictEqual((await browser.request('POST', '/auth/refresh')).status, 200);
  }],
  ['forged tokens and tokens without a session are refused', async () => {
    await new Browser().request('POST', '/auth/register', ada);
    const { id, email, role } = await prisma.user.findFirstOrThrow();
    for (const token of [
      jwt.sign({ userId: id, email, role, sessionId: 'x' }, 'other-secret'),
      jwt.sign({ userId: id, email, role }, 'test-access-secret'),
    ]) {
      const browser = new Browser();
      browser.cookies.set('devmind_token', token);
      assert.strictEqual(await browser.me(), null);
    }
  }],
  ['Google: first time creates the account, second time signs in to it', async () => {
    google('g1', 'ada@example.test');
    const first = new Browser();
    assert.strictEqual((await first.oauth('google')).location, 'http://web.test/app/overview');
    const me = await first.me();
    assert.deepStrictEqual([me.email, me.name, me.provider, me.googleConnected], ['ada@example.test', 'Ada Byron', 'google', true]);
    google('g1', 'renamed@example.test');
    const second = new Browser();
    await second.oauth('google');
    assert.strictEqual((await second.me()).id, me.id);
    assert.strictEqual(await prisma.user.count(), 1);
  }],
  ['GitHub: uses the verified primary email and keeps the repository token private', async () => {
    github(7, [{ email: 'old@example.test', verified: true }, { email: 'ada@example.test', primary: true, verified: true }]);
    const browser = new Browser();
    assert.strictEqual((await browser.oauth('github')).location, 'http://web.test/app/overview');
    const me = await browser.me();
    assert.deepStrictEqual([me.email, me.name, me.githubConnected], ['ada@example.test', 'adab', true]);
    assert.ok(!JSON.stringify(me).includes('provider-token'));
    assert.strictEqual((await prisma.user.findFirstOrThrow()).githubToken, 'provider-token');
  }],
  ['Google and GitHub with the same verified email are one account', async () => {
    google('g1', 'ada@example.test');
    await new Browser().oauth('google');
    github(7, [{ email: 'Ada@example.test', primary: true, verified: true }]);
    const browser = new Browser();
    await browser.oauth('github');
    const me = await browser.me();
    assert.deepStrictEqual([me.googleConnected, me.githubConnected, await prisma.user.count()], [true, true, 1]);
  }],
  ['cancelling at Google shows an error and signs nobody in', async () => {
    const browser = new Browser();
    failsWith(browser, await browser.request('GET', '/auth/google/callback?error=access_denied'), 'cancelled', 'google');
    assert.strictEqual(await prisma.user.count(), 0);
  }],
  ['a rejected client secret or code shows its own error and creates nobody', async () => {
    for (const [name, tokenError, code] of [
      ['google', 'invalid_client', 'bad_credentials'],
      ['github', 'incorrect_client_credentials', 'bad_credentials'],
      ['google', 'invalid_grant', 'failed'],
      ['github', 'bad_verification_code', 'failed'],
    ] as const) {
      // GitHub reports these errors with status 200.
      provider = { tokenStatus: name === 'github' ? 200 : 401, tokenError, profile: {} };
      const browser = new Browser();
      failsWith(browser, await browser.oauth(name), code, name);
    }
    assert.strictEqual(await prisma.user.count(), 0);
  }],
  ['no verified email: an error, not an invented address', async () => {
    google('g1', undefined);
    let browser = new Browser();
    failsWith(browser, await browser.oauth('google'), 'no_verified_email', 'google');
    google('g1', 'ada@example.test', false);
    browser = new Browser();
    failsWith(browser, await browser.oauth('google'), 'no_verified_email', 'google');
    github(7, [{ email: 'ada@example.test', primary: true, verified: false }]);
    browser = new Browser();
    failsWith(browser, await browser.oauth('github'), 'no_verified_email', 'github');
    assert.strictEqual(await prisma.user.count(), 0);
  }],
  ['a callback this browser did not start is refused', async () => {
    google('g1', 'ada@example.test');
    const browser = new Browser();
    failsWith(browser, await browser.request('GET', '/auth/google/callback?code=abc&state=google.1'), 'expired', 'google');
    failsWith(browser, await browser.request('GET', '/auth/google/callback?code=abc'), 'expired', 'google');
  }],
  ['missing Google settings: a clear error instead of a crash', async () => {
    const id = env.GOOGLE_CLIENT_ID;
    env.GOOGLE_CLIENT_ID = '';
    try {
      const browser = new Browser();
      failsWith(browser, await browser.request('GET', '/auth/google'), 'not_configured', 'google');
    } finally {
      env.GOOGLE_CLIENT_ID = id;
    }
  }],
  ['an email already linked to another Google account is not taken over', async () => {
    google('g1', 'ada@example.test');
    await new Browser().oauth('google');
    google('g2', 'ada@example.test');
    const browser = new Browser();
    failsWith(browser, await browser.oauth('google'), 'account_conflict', 'google');
  }],
  ['registering somebody else\'s address first gives no way into their account', async () => {
    const squatter = new Browser();
    await squatter.request('POST', '/auth/register', ada);
    google('g1', 'ada@example.test');
    const owner = new Browser();
    await owner.oauth('google');
    assert.strictEqual((await owner.me()).email, 'ada@example.test');
    assert.strictEqual(await squatter.me(), null);
    const retry = await new Browser().request('POST', '/auth/login', ada);
    assert.strictEqual(retry.status, 401);
    assert.match(retry.json.message, /Sign in with Google/);
  }],
  ['projects belong to the account that scanned them', async () => {
    const owner = new Browser();
    await owner.request('POST', '/auth/register', ada);
    const other = new Browser();
    await other.request('POST', '/auth/register', { ...ada, email: 'bob@example.test' });
    const nobody = new Browser();
    const opened = async (browser: Browser) => {
      const [report, repo, files] = [await browser.request('GET', '/overview'), await browser.request('GET', '/github/active-repo'), await browser.request('GET', '/twin/files')];
      assert.deepStrictEqual([report.json.data.fullName, files.json.data.repository], [repo.json.data.fullName, repo.json.data.fullName]);
      assert.strictEqual(report.json.data.isSample, repo.json.data.isSample);
      assert.ok(!('scratchDir' in repo.json.data), 'the folder on the server stays on the server');
      return report.json.data.fullName;
    };
    assert.deepStrictEqual([await opened(owner), await opened(other), await opened(nobody)], ['bookshop', 'bookshop', 'bookshop']);

    const add = async (name: string, scannedAt: string) => {
      const directory = path.join(workingDirectory, 'scratch', 'repos', `ada_${name}`);
      fs.mkdirSync(directory, { recursive: true });
      fs.writeFileSync(path.join(directory, 'main.js'), `function ${name}() {}\n${name}();\n`);
      const analysisData = { name, owner: 'ada', fullName: `ada/${name}`, cloneUrl: `https://github.com/ada/${name}.git`, defaultBranch: 'main', scannedAt, scratchDir: directory };
      const row = await prisma.repositoryHistory.create({
        data: {
          user: { connect: { email: 'ada@example.test' } }, fullName: `ada/${name}`, repoName: name, owner: 'ada', repoUrl: analysisData.cloneUrl,
          healthGrade: 'A', maintainabilityScore: 1, totalFiles: 1, totalLoc: 2, primaryLanguage: 'JavaScript', framework: 'None', techStack: [], analysisData, scannedAt,
        },
      });
      return row.id;
    };
    const first = await add('first', '2026-01-01T00:00:00.000Z');
    const second = await add('second', '2026-01-02T00:00:00.000Z');

    // The project scanned last opens by itself, its report is built and stored, and nobody else sees it.
    assert.deepStrictEqual([await opened(owner), await opened(other), await opened(nobody)], ['ada/second', 'bookshop', 'bookshop']);
    const stored = await prisma.repositoryHistory.findUniqueOrThrow({ where: { id: second } });
    assert.strictEqual((stored.analysisData as any).overview.fullName, 'ada/second');
    assert.notStrictEqual(stored.maintainabilityScore, 1);

    // Choosing another one.
    assert.strictEqual((await other.request('POST', `/history/select/${first}`)).status, 404);
    assert.strictEqual((await owner.request('POST', `/history/select/${first}`)).status, 200);
    assert.deepStrictEqual([await opened(owner), await opened(other)], ['ada/first', 'bookshop']);
    const comparison = await owner.request('POST', '/history/compare', { repoIdA: first, repoIdB: second });
    assert.strictEqual(comparison.json.data.comparison.scoreDelta, 0);
    assert.strictEqual((await other.request('POST', '/history/compare', { repoIdA: first, repoIdB: second })).status, 404);

    // Lists hold no analysis, and only your own projects.
    const list = async (browser: Browser) => (await browser.request('GET', '/history')).json.data;
    assert.deepStrictEqual((await list(owner)).map((item: any) => [item.fullName, 'analysisData' in item]), [['ada/second', false], ['ada/first', false]]);
    assert.deepStrictEqual([await list(other), await list(nobody)], [[], []]);

    // Files that are gone are said to be gone; no other project is shown in their place.
    await owner.request('POST', `/history/select/${second}`);
    fs.rmSync(path.join(workingDirectory, 'scratch', 'repos', 'ada_second'), { recursive: true });
    assert.strictEqual((await owner.request('GET', '/twin/files')).status, 409);
    assert.strictEqual((await owner.request('GET', '/overview')).status, 200, 'the stored report still works');

    // Deleting.
    assert.strictEqual((await other.request('DELETE', `/history/${second}`)).status, 404);
    assert.strictEqual((await nobody.request('DELETE', `/history/${second}`)).status, 401);
    assert.strictEqual((await owner.request('DELETE', `/history/${second}`)).status, 200);
    assert.strictEqual(await opened(owner), 'ada/first');
    await owner.request('DELETE', `/history/${first}`);
    assert.strictEqual(await opened(owner), 'bookshop');
  }],
  ['scanning needs an account and a repository name', async () => {
    const scan = (browser: Browser, owner: string, repo: string) => browser.request('POST', '/github/select-repo', { owner, repo });
    assert.strictEqual((await scan(new Browser(), 'a', 'b')).status, 401);
    const browser = new Browser();
    await browser.request('POST', '/auth/register', ada);
    for (const [owner, repo] of [['..', 'b'], ['a', '../../b'], ['a b', 'c'], ['', 'c']]) assert.strictEqual((await scan(browser, owner, repo)).status, 400);
    assert.strictEqual((await browser.request('GET', '/github/debug-state')).json.data.currentStageNumber, 0);
  }],
  ['the sample cannot be changed', async () => {
    const result = await new Browser().request('POST', '/twin/apply-fix', { targetPath: 'server/config.ts', fixedCode: 'x' });
    assert.strictEqual(result.status, 400);
  }],
];

let failed = 0;
for (const [name, run] of tests) {
  await prisma.user.deleteMany();
  try {
    await run();
    console.log(`  ✓ ${name}`);
  } catch (error) {
    failed++;
    console.error(`  ✗ ${name}\n`, error);
  }
}
await prisma.user.deleteMany();
await prisma.$disconnect();
process.chdir(os.tmpdir());
fs.rmSync(workingDirectory, { recursive: true, force: true });
fake.server.close();
api.server.close();
console.log(failed ? `${failed} of ${tests.length} failed` : `All ${tests.length} auth tests passed`);
process.exit(failed ? 1 : 0);
