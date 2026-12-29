import assert from 'assert';
import fs from 'fs';
import { analyzeFileChanges } from '../twin/impact/changeImpact.js';
import { ChangeImpactAnalysis, EntityChangeType } from '../twin/impact/types.js';
import { FIXTURE, createRepository, edit } from './changeImpactFixture.js';
import { SHAPES } from './changeImpactShapes.js';

/**
 * Scenario tests for the change impact engine. Expected impact sets are complete and exact: an item missing from the
 * result is a missed impact, an item not listed here is a false positive, and either one fails the run.
 */
export interface Scenario {
  name: string;
  /** Repository to run against; defaults to the shared full-stack fixture. */
  files?: Record<string, string>;
  file: string;
  edits: [string, string][];
  changed: { entity: string; change: EntityChangeType; line?: number }[];
  direct: string[];
  indirect: string[];
  breaking?: string[];
  check?: (result: ChangeImpactAnalysis) => void;
}

const LOGIN_CHAIN = [
  'server/routes/auth.routes.ts#POST /login',
  'web/api/auth.api.ts#loginRequest',
  'web/hooks/useLogin.ts#useLogin.submit',
  'web/hooks/useLogin.ts#useLogin',
  'web/components/LoginForm.tsx#LoginForm',
  'tests/auth.routes.test.ts#POST login returns a token',
];
const LOGIN = 'server/services/auth.service.ts#AuthService.login';
const LOGIN_HANDLER = 'server/controllers/auth.controller.ts#loginHandler';
const LOGIN_TEST = 'tests/auth.service.test.ts#AuthService.logs in';
const LOGOUT_CHAIN = ['server/routes/auth.routes.ts#POST /logout', 'web/api/auth.api.ts#logoutRequest', 'tests/auth.service.test.ts#AuthService.logs out'];
const APP_MOUNTS = ['server/app.ts#use /api/auth authRoutes', 'server/app.ts#use /api/users userRoutes'];
const LIST_CHAIN = ['server/routes/user.routes.ts#GET /', 'web/api/user.api.ts#fetchUsers', 'web/components/UserList.tsx#UserList'];

const scenarios: Scenario[] = [
  {
    name: '1. One line inside a function (condition in auth.service.ts)',
    file: 'server/services/auth.service.ts',
    edits: [['if (!user || user.password !== password) {', 'if (!user || user.password === password) {']],
    changed: [{ entity: LOGIN, change: 'body', line: 7 }],
    direct: [LOGIN_HANDLER, LOGIN_TEST],
    indirect: LOGIN_CHAIN,
    check(result) {
      assert.deepStrictEqual(
        result.changedFiles[0].lines.map((line) => [line.type, line.oldLine, line.newLine]),
        [['modified', 7, 7]],
        'exactly line 7 is reported as modified'
      );
      assert.deepStrictEqual(result.affectedApis[0].routePaths, ['/api/auth/login'], 'the endpoint is reported with its mounted path');
      assert.strictEqual(result.compilerFindings.length, 0);
    },
  },
  {
    name: '2a. Function renamed',
    file: 'server/services/user.service.ts',
    edits: [['export async function findUserByEmail(', 'export async function getUserByEmail(']],
    changed: [{ entity: 'server/services/user.service.ts#findUserByEmail', change: 'renamed', line: 3 }],
    direct: [LOGIN],
    // auth.service.ts still imports the old name, so it cannot be loaded, and neither can what imports it up to app.ts.
    // Without app.ts no endpoint answers, not even those that have nothing to do with the renamed function.
    indirect: [LOGIN_HANDLER, LOGIN_TEST, ...LOGIN_CHAIN, ...LOGOUT_CHAIN, ...APP_MOUNTS, ...LIST_CHAIN],
    breaking: [LOGIN, LOGIN_HANDLER, LOGIN_TEST, ...LOGIN_CHAIN.filter((id) => !/useLogin|LoginForm/.test(id)), ...LOGOUT_CHAIN, ...APP_MOUNTS, ...LIST_CHAIN.slice(0, 2)],
    check: (result) => {
      assert(result.compilerFindings.some((item) => item.code === 'TS2305' || item.code === 'TS2724'), 'the broken import is confirmed by the compiler');
      assert.deepStrictEqual(
        result.loadFailures.map((item) => [item.file, item.kind]),
        [
          ['server/services/auth.service.ts', 'missing-export'],
          ['server/controllers/auth.controller.ts', 'imports-broken-file'],
          ['tests/auth.service.test.ts', 'imports-broken-file'],
          ['server/routes/auth.routes.ts', 'imports-broken-file'],
          ['server/app.ts', 'imports-broken-file'],
          ['tests/auth.routes.test.ts', 'imports-broken-file'],
        ]
      );
      const app = result.loadFailures.find((item) => item.file === 'server/app.ts')!;
      assert(app.isEntry, 'app.ts is where the program starts');
      assert.deepStrictEqual(app.chain, ['server/app.ts', 'server/routes/auth.routes.ts', 'server/controllers/auth.controller.ts', 'server/services/auth.service.ts']);
    },
  },
  {
    name: '2b. Required parameter added',
    file: 'server/utils/jwt.ts',
    edits: [['signToken(userId: string): string', 'signToken(userId: string, ttl: number): string']],
    changed: [{ entity: 'server/utils/jwt.ts#signToken', change: 'signature', line: 3 }],
    direct: [LOGIN],
    indirect: [LOGIN_HANDLER, LOGIN_TEST, ...LOGIN_CHAIN],
    breaking: [LOGIN],
    check: (result) => assert(result.compilerFindings.some((item) => item.code === 'TS2554' && item.line === 10), 'the failing call site is located'),
  },
  {
    name: '2c. Parameter renamed (positional callers keep working)',
    file: 'server/utils/format.ts',
    edits: [
      ['formatName(name: string)', 'formatName(value: string)'],
      ['return name.trim()', 'return value.trim()'],
    ],
    changed: [{ entity: 'server/utils/format.ts#formatName', change: 'signature' }],
    direct: ['tests/format.test.ts#trims names'],
    indirect: [],
    breaking: [],
    check: (result) => assert.strictEqual(result.changedEntities[0].contractChange, false),
  },
  {
    name: '2d. Return type changed',
    file: 'server/services/auth.service.ts',
    edits: [
      ['static logout(userId: string): boolean {', 'static logout(userId: string): string {'],
      ['return userId.length > 0;', 'return userId;'],
    ],
    changed: [{ entity: 'server/services/auth.service.ts#AuthService.logout', change: 'signature' }],
    direct: ['server/controllers/auth.controller.ts#logoutHandler', 'tests/auth.service.test.ts#AuthService.logs out'],
    indirect: ['server/routes/auth.routes.ts#POST /logout', 'web/api/auth.api.ts#logoutRequest'],
    check: (result) => assert(result.changedEntities[0].details.some((text) => text.includes('`boolean` to `string`'))),
  },
  {
    name: '3a. Shared configuration value read by one consumer',
    file: 'server/config/env.ts',
    edits: [['PORT: 3000', 'PORT: 4000']],
    changed: [{ entity: 'server/config/env.ts#env.PORT', change: 'value', line: 2 }],
    direct: ['server/app.ts#start'],
    indirect: [],
  },
  {
    name: '3b. Shared configuration value read by several consumers',
    file: 'server/config/env.ts',
    edits: [["JWT_SECRET: 'dev-secret'", "JWT_SECRET: 'other-secret'"]],
    changed: [{ entity: 'server/config/env.ts#env.JWT_SECRET', change: 'value', line: 3 }],
    direct: ['server/utils/jwt.ts#signToken', 'server/utils/jwt.ts#verifyToken'],
    indirect: [LOGIN, LOGIN_HANDLER, LOGIN_TEST, ...LOGIN_CHAIN, 'server/middleware/requireAuth.ts#requireAuth', ...LIST_CHAIN],
  },
  {
    name: '4a. API response field removed',
    file: 'server/controllers/auth.controller.ts',
    edits: [['res.json({ token: result.token, userName: result.userName });', 'res.json({ accessToken: result.token, userName: result.userName });']],
    changed: [{ entity: LOGIN_HANDLER, change: 'body', line: 6 }],
    direct: ['server/routes/auth.routes.ts#POST /login'],
    indirect: LOGIN_CHAIN.slice(1),
    breaking: ['web/api/auth.api.ts#loginRequest', 'tests/auth.routes.test.ts#POST login returns a token'],
    check: (result) => assert(result.changedEntities[0].details.some((text) => text.includes('no longer contains `token`'))),
  },
  {
    name: '4b. Route path changed',
    file: 'server/routes/auth.routes.ts',
    edits: [["router.post('/login'", "router.post('/sign-in'"]],
    changed: [{ entity: 'server/routes/auth.routes.ts#POST /login', change: 'renamed', line: 5 }],
    direct: ['web/api/auth.api.ts#loginRequest', 'tests/auth.routes.test.ts#POST login returns a token'],
    indirect: ['web/hooks/useLogin.ts#useLogin.submit', 'web/hooks/useLogin.ts#useLogin', 'web/components/LoginForm.tsx#LoginForm'],
    breaking: ['web/api/auth.api.ts#loginRequest', 'tests/auth.routes.test.ts#POST login returns a token'],
  },
  {
    name: '5a. Database field renamed',
    file: 'prisma/schema.prisma',
    edits: [['email    String @unique', 'mail     String @unique']],
    changed: [{ entity: 'prisma/schema.prisma#User.email', change: 'renamed', line: 3 }],
    direct: ['server/services/user.service.ts#findUserByEmail'],
    indirect: [LOGIN, LOGIN_HANDLER, LOGIN_TEST, ...LOGIN_CHAIN],
    breaking: ['server/services/user.service.ts#findUserByEmail'],
  },
  {
    name: '5b. Database field used through a returned record',
    file: 'prisma/schema.prisma',
    edits: [['name     String', 'name     String?']],
    changed: [{ entity: 'prisma/schema.prisma#User.name', change: 'type', line: 4 }],
    // listUsers selects it, login reads it from the record, findUserByEmail returns full records.
    direct: ['server/services/user.service.ts#listUsers', LOGIN, 'server/services/user.service.ts#findUserByEmail'],
    indirect: ['server/controllers/user.controller.ts#listUsersHandler', ...LIST_CHAIN, LOGIN_HANDLER, LOGIN_TEST, ...LOGIN_CHAIN],
  },
  {
    name: '6a. Function added',
    file: 'server/utils/format.ts',
    edits: [['export function formatName', 'export function shout(text: string) {\n  return text.toUpperCase();\n}\n\nexport function formatName']],
    changed: [{ entity: 'server/utils/format.ts#shout', change: 'added' }],
    direct: [],
    indirect: [],
  },
  {
    name: '6b. Function added and used by a changed function',
    file: 'server/utils/format.ts',
    edits: [
      ['export function formatName', 'function squash(text: string) {\n  return text.replace(/ +/g, " ");\n}\n\nexport function formatName'],
      ['return name.trim();', 'return squash(name.trim());'],
    ],
    changed: [
      { entity: 'server/utils/format.ts#squash', change: 'added' },
      { entity: 'server/utils/format.ts#formatName', change: 'body' },
    ],
    direct: ['tests/format.test.ts#trims names'],
    indirect: [],
  },
  {
    name: '6c. Function deleted',
    file: 'server/services/user.service.ts',
    edits: [['export async function listUsers() {\n  return prisma.user.findMany({ select: { id: true, name: true } });\n}\n', '']],
    changed: [{ entity: 'server/services/user.service.ts#listUsers', change: 'deleted' }],
    direct: ['server/controllers/user.controller.ts#listUsersHandler'],
    // The import in user.routes.ts still works, but the controller's does not: that stops app.ts and every endpoint in it.
    indirect: [...LIST_CHAIN, ...APP_MOUNTS, ...LOGIN_CHAIN, ...LOGOUT_CHAIN.slice(0, 2)],
    breaking: ['server/controllers/user.controller.ts#listUsersHandler', ...LIST_CHAIN.slice(0, 2), ...APP_MOUNTS, ...LOGIN_CHAIN.filter((id) => !/useLogin|LoginForm/.test(id)), ...LOGOUT_CHAIN.slice(0, 2)],
  },
  {
    name: '7. Middleware condition changed',
    file: 'server/middleware/requireAuth.ts',
    edits: [['return res.status(401).end();', 'return res.status(403).end();']],
    changed: [{ entity: 'server/middleware/requireAuth.ts#requireAuth', change: 'body', line: 6 }],
    direct: ['server/routes/user.routes.ts#GET /'],
    indirect: LIST_CHAIN.slice(1),
  },
  {
    name: '8. Mount path changed',
    file: 'server/app.ts',
    edits: [["app.use('/api/users', userRoutes)", "app.use('/api/members', userRoutes)"]],
    changed: [{ entity: 'server/app.ts#use /api/users userRoutes', change: 'body', line: 8 }],
    direct: ['server/routes/user.routes.ts#GET /'],
    indirect: LIST_CHAIN.slice(1),
  },
  {
    name: '9. Comment and formatting only',
    file: 'server/services/auth.service.ts',
    edits: [["      throw new Error('Invalid credentials');", "      // Do not reveal which part was wrong.\n      throw new Error(\n        'Invalid credentials'\n      );"]],
    changed: [],
    direct: [],
    indirect: [],
    check: (result) => assert.strictEqual(result.semanticChange, false),
  },
];

function list(items: string[]): string {
  return items.length === 0 ? '      (none)' : items.map((item) => `      ${item}`).join('\n');
}

function run(root: string, scenario: Scenario): boolean {
  const original = (scenario.files || FIXTURE)[scenario.file];
  const modified = scenario.edits.reduce((text, [from, to]) => edit(text, from, to), original);
  const result = analyzeFileChanges(root, [{ path: scenario.file, before: original, after: modified }]);

  const actual = [...result.direct, ...result.indirect];
  const expected = [...scenario.direct, ...scenario.indirect];
  const problems: string[] = [];
  const compare = (what: string, want: string[], got: string[]) => {
    const missing = want.filter((item) => !got.includes(item));
    const extra = got.filter((item) => !want.includes(item));
    if (missing.length) problems.push(`${what} missing: ${missing.join(', ')}`);
    if (extra.length) problems.push(`${what} unexpected: ${extra.join(', ')}`);
  };
  compare('direct', scenario.direct, result.direct.map((item) => item.entityId));
  compare('indirect', scenario.indirect, result.indirect.map((item) => item.entityId));
  compare('changed', scenario.changed.map((item) => `${item.entity} (${item.change})`), result.changedEntities.map((item) => `${item.entityId} (${item.change})`));
  if (scenario.breaking) compare('breaking', scenario.breaking, actual.filter((item) => item.effect === 'breaking').map((item) => item.entityId));
  for (const change of scenario.changed) {
    const found = result.changedEntities.find((item) => item.entityId === change.entity);
    if (change.line && !found?.lines.some((line) => line.oldLine === change.line)) problems.push(`line ${change.line} not attributed to ${change.entity}`);
  }
  for (const item of actual) {
    const ends = item.path.length >= 2 && item.path[0].entityId === item.entityId && item.path.slice(0, -1).every((step) => step.via && step.via.line > 0);
    if (!ends || item.path.length !== item.depth + 1) problems.push(`no complete dependency path for ${item.entityId}`);
  }
  const crash = result.limitations.flatMap((item) => item.locations || []).find((item) => item.snippet?.startsWith('Internal analysis error'));
  if (crash) problems.push(`${crash.file}: ${crash.snippet}`);
  if (new Set(actual.map((item) => item.entityId)).size !== actual.length) problems.push('duplicate results');
  try {
    scenario.check?.(result);
  } catch (error) {
    problems.push((error as Error).message);
  }

  const ids = actual.map((item) => item.entityId);
  console.log(`\n${problems.length === 0 ? '[PASS]' : '[FAIL]'} ${scenario.name}`);
  console.log(`    Changed entity:\n${list(result.changedEntities.map((item) => `${item.entityId} [${item.change}] ${item.details.join('; ')}`))}`);
  console.log(`    Expected impacted entities:\n${list(expected)}`);
  console.log(`    Actual impacted entities:\n${list(actual.map((item) => `${item.entityId} [${item.impact} depth ${item.depth}, ${item.effect}, ${item.confidence}]`))}`);
  console.log(`    Missing impacts:\n${list(expected.filter((item) => !ids.includes(item)))}`);
  console.log(`    False positives:\n${list(ids.filter((item) => !expected.includes(item)))}`);
  for (const problem of problems) console.log(`    !! ${problem}`);
  return problems.length === 0;
}

function runAll(items: Scenario[]): number {
  let failures = 0;
  const roots = new Map<Record<string, string>, string>();
  try {
    for (const scenario of items) {
      const files = scenario.files || FIXTURE;
      if (!roots.has(files)) roots.set(files, createRepository(files));
      if (!run(roots.get(files)!, scenario)) failures++;
    }
  } finally {
    for (const root of roots.values()) fs.rmSync(root, { recursive: true, force: true });
  }
  return failures;
}

const all = [...scenarios, ...SHAPES];
const failed = runAll(all);
console.log(`\n${all.length - failed}/${all.length} change impact scenarios passed.`);
if (failed > 0) process.exit(1);
