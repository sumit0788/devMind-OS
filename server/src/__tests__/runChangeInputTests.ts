import assert from 'assert';
import { execFileSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { ImpactAnalyzer, TargetResolutionError } from '../twin/impactAnalyzer.js';
import { RiskEngine } from '../twin/riskEngine.js';
import { analyzeFileChanges, readGitChanges } from '../twin/impact/changeImpact.js';
import { diffLines } from '../twin/impact/lineDiff.js';
import { getRepositoryGraph } from '../twin/impact/repositoryGraph.js';
import { isSecretFile, resolveInside } from '../twin/impact/sourceFiles.js';
import { FIXTURE, createRepository, edit, writeFile } from './changeImpactFixture.js';

/** How a change gets into the engine: diffs, git, textual requests, the graph cache and the risk score. */
const AUTH = 'server/services/auth.service.ts';
const USERS = 'server/services/user.service.ts';
const root = createRepository();
const git = (...args: string[]) =>
  execFileSync('git', ['-c', 'user.name=test', '-c', 'user.email=test@example.invalid', '-c', 'commit.gpgsign=false', '-c', 'core.autocrlf=false', ...args], { cwd: root, stdio: 'pipe' });
const describe = (changeDescription: string, extra: object = {}) => ImpactAnalyzer.analyzeChangeRequest({ changeDescription, ...extra }, root);
const changedIds = (result: ReturnType<typeof describe>) => result.analysis.changedEntities.map((item) => item.entityId);
const expectUnresolved = (changeDescription: string, extra: object = {}, candidates = 0) => {
  assert.throws(
    () => describe(changeDescription, extra),
    (error: unknown) => error instanceof TargetResolutionError && error.failure.candidates.length >= candidates,
    `"${changeDescription}" must not resolve to a guess`
  );
};

const tests: [string, () => void][] = [
  ['line diff classifies modified, added and deleted lines', () => {
    const changes = diffLines('a\nb\nc\nd\ne', 'a\nB\nc\ne\nf');
    assert.deepStrictEqual(changes.map((item) => [item.type, item.oldLine, item.newLine]), [['modified', 2, 2], ['deleted', 4, undefined], ['added', undefined, 5]]);
    assert.deepStrictEqual(diffLines('x\ny', 'x\ny'), []);
  }],
  ['Windows and Unix line endings compare equal', () => {
    const result = analyzeFileChanges(root, [{ path: AUTH, before: FIXTURE[AUTH], after: FIXTURE[AUTH].replace(/\n/g, '\r\n') }]);
    assert.strictEqual(result.semanticChange, false);
    assert.strictEqual(result.changedFiles.length, 0);
  }],
  ['moving a function is not a change', () => {
    const [first, second] = FIXTURE[USERS].split('\n\nexport async function listUsers');
    const [imports, find] = first.split('\n\n');
    const after = `${imports}\n\nexport async function listUsers${second}\n${find}\n`;
    const result = analyzeFileChanges(root, [{ path: USERS, before: FIXTURE[USERS], after }]);
    assert.deepStrictEqual(result.changedEntities, []);
  }],
  ['the members of a new class are part of the change, not affected by it', () => {
    const after = "import { formatName } from '../utils/format';\n\nexport class Greeter {\n  static greet(name: string) {\n    return Greeter.prefix() + formatName(name);\n  }\n  static prefix() {\n    return 'Hi ';\n  }\n}\n";
    const result = analyzeFileChanges(root, [{ path: 'server/services/greeter.ts', before: null, after }]);
    assert.deepStrictEqual(result.changedEntities.map((item) => [item.qualifiedName, item.change]), [['Greeter', 'added']]);
    assert.deepStrictEqual([...result.direct, ...result.indirect], []);
  }],
  ['a syntax error in the edited source is reported, not hidden', () => {
    const result = analyzeFileChanges(root, [{ path: AUTH, before: FIXTURE[AUTH], after: edit(FIXTURE[AUTH], 'return userId.length > 0;', 'return userId.length > ;') }]);
    assert.deepStrictEqual([result.compilerFindings[0].code, result.compilerFindings[0].file], ['Syntax error', AUTH]);
    assert.strictEqual(result.loadFailures[0].kind, 'syntax');
    assert(result.loadFailures.some((item) => item.file === 'server/app.ts' && item.isEntry));
    assert.deepStrictEqual(result.changedEntities.map((item) => item.qualifiedName), ['AuthService.logout']);
  }],
  ['uncommitted git changes are compared with HEAD', () => {
    git('init', '-q');
    git('add', '-A');
    git('commit', '-qm', 'base');
    assert.deepStrictEqual(readGitChanges(root), []);
    writeFile(root, AUTH, edit(FIXTURE[AUTH], 'user.password !== password', 'user.password === password'));
    writeFile(root, 'server/utils/extra.ts', 'export const extra = 1;\n');
    const changes = readGitChanges(root);
    assert.deepStrictEqual(changes.map((item) => [item.path, item.before === null]), [[AUTH, false], ['server/utils/extra.ts', true]]);
    const result = ImpactAnalyzer.analyzeFileChanges(changes, root, 'git').analysis;
    assert.deepStrictEqual(result.changedEntities.map((item) => [item.qualifiedName, item.change]), [['AuthService.login', 'body'], ['extra', 'added']]);
    assert(result.affectedApis.some((item) => item.name === 'POST /login'));
    assert.throws(() => readGitChanges(root, { base: '--output=x' }));
  }],
  ['the graph is reused until a file changes and then sees the new code', () => {
    getRepositoryGraph(root);
    assert.strictEqual(getRepositoryGraph(root).reused, true);
    writeFile(root, 'server/utils/caller.ts', "import { formatName } from './format';\n\nexport const shown = () => formatName('x');\n");
    const { graph, reused } = getRepositoryGraph(root);
    assert.strictEqual(reused, false);
    assert(graph.store.incoming.get('server/utils/format.ts#formatName')!.some((edge) => edge.from === 'server/utils/caller.ts#shown'));
    fs.rmSync(path.join(root, 'server/utils/caller.ts'));
    assert(!getRepositoryGraph(root).graph.store.incoming.get('server/utils/format.ts#formatName')!.some((edge) => edge.from.includes('caller')));
  }],
  ['"rename X to Y" is applied and type-checked', () => {
    const result = describe('Rename function signToken to createToken');
    assert.deepStrictEqual(changedIds(result), ['server/utils/jwt.ts#signToken']);
    assert.strictEqual(result.analysis.changedEntities[0].change, 'renamed');
    assert(result.analysis.compilerFindings.some((item) => item.file === AUTH));
  }],
  ['a file plus an operation targets the named declaration, not the whole file', () => {
    assert.deepStrictEqual(changedIds(describe('Remove express from this file', { fileName: 'app.ts' })), ['server/app.ts#import express']);
    assert.deepStrictEqual(changedIds(describe('Change logout', { fileName: 'auth.service.ts' })), [`${AUTH}#AuthService.logout`]);
    assert.deepStrictEqual(changedIds(describe('change line 11', { fileName: AUTH })), [`${AUTH}#AuthService.login`]);
  }],
  ['a file without a named declaration is analysed as a whole and says so', () => {
    const result = describe('Rework this file', { fileName: 'jwt.ts' });
    assert.deepStrictEqual(changedIds(result), ['server/utils/jwt.ts#signToken', 'server/utils/jwt.ts#verifyToken']);
    assert(result.analysis.limitations.some((item) => item.code === 'UNSPECIFIED_CHANGE'));
  }],
  ['routes and packages can be named', () => {
    assert.deepStrictEqual(changedIds(describe('Change the response of POST /api/auth/login')), ['server/routes/auth.routes.ts#POST /login']);
    const result = describe('Remove dependency supertest');
    assert.deepStrictEqual(changedIds(result), ['tests/auth.routes.test.ts#import supertest']);
    assert.deepStrictEqual(result.analysis.direct.map((item) => item.name), ['POST login returns a token']);
  }],
  ['unknown and ambiguous targets are refused', () => {
    expectUnresolved('Rename function missingThing to other');
    expectUnresolved('Change logout', { fileName: 'does-not-exist.ts' });
    expectUnresolved('Remove missingThing', { fileName: 'app.ts' });
    expectUnresolved('Change missingThing', { fileName: 'app.ts' });
    // AuthService.login and the unrelated legacy login().
    expectUnresolved('Change the login function', {}, 2);
  }],
  ['risk points add up, carry evidence and are reproducible', () => {
    const before = fs.readFileSync(path.join(root, AUTH), 'utf-8');
    const analyse = (from: string, to: string) => ImpactAnalyzer.analyzeFileChanges([{ path: AUTH, before, after: edit(before, from, to) }], root);
    const impact = analyse('static async login(email: string, password: string)', 'static async login(email: string, password: string, otp: string)');
    const risk = RiskEngine.evaluateImpact(impact);
    assert.strictEqual(risk.score, risk.factors.reduce((sum, factor) => sum + factor.points, 0));
    assert(risk.factors.every((factor) => factor.points <= factor.maxPoints && (factor.points === 0 || factor.label === 'Missing test coverage' || factor.evidence.length > 0)));
    assert.deepStrictEqual(RiskEngine.evaluateImpact(impact), risk);
    assert.strictEqual(risk.finalVerdict, 'REQUEST CHANGES');
    assert(risk.recommendedActions.some((action) => action.kind === 'test' && action.file === 'tests/auth.service.test.ts'));
    const comment = RiskEngine.evaluateImpact(analyse('static logout(', '// note\n  static logout('));
    assert.strictEqual(comment.score, 0);
    assert(risk.score > RiskEngine.evaluateImpact(analyse('userId.length > 0', 'userId.length > 1')).score);
  }],
  ['removing a whole file breaks what imports it, and secrets are never read', () => {
    const file = 'server/utils/jwt.ts';
    const result = analyzeFileChanges(root, [{ path: file, before: FIXTURE[file], after: null }]);
    assert.deepStrictEqual(result.changedEntities.map((item) => [item.qualifiedName, item.change]).slice(-2), [['signToken', 'deleted'], ['verifyToken', 'deleted']]);
    assert(result.compilerFindings.some((item) => item.file === AUTH && item.code === 'TS2307'));
    assert.deepStrictEqual(['.env', 'server/.env.local', '.env.example'].map(isSecretFile), [true, true, false]);
  }],
  ['paths outside the repository are rejected', () => {
    assert.strictEqual(resolveInside(root, '../secret.txt'), null);
    assert.strictEqual(resolveInside(root, path.resolve(root, '..', 'secret.txt')), null);
    assert.strictEqual(resolveInside(root, AUTH), path.join(root, AUTH));
  }],
];

let failed = 0;
for (const [name, test] of tests) {
  try {
    test();
    console.log(`[PASS] ${name}`);
  } catch (error) {
    failed++;
    console.log(`[FAIL] ${name}\n    ${(error as Error).message}`);
  }
}
fs.rmSync(root, { recursive: true, force: true });
console.log(`\n${tests.length - failed}/${tests.length} change input tests passed.`);
if (failed > 0) process.exit(1);
