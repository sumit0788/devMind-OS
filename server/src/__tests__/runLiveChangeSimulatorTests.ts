import assert from 'assert';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { ImpactAnalyzer, TargetResolutionError } from '../twin/impactAnalyzer.js';

function writeFile(root: string, relativePath: string, content: string) {
  const fullPath = path.join(root, relativePath);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, content, 'utf-8');
}

function expectUnresolved(root: string, changeDescription: string) {
  try {
    ImpactAnalyzer.analyzeChangeRequest({ changeDescription }, root);
  } catch (err) {
    assert(err instanceof TargetResolutionError, `Expected TARGET_NOT_RESOLVED for "${changeDescription}"`);
    assert.strictEqual(err.failure.code, 'TARGET_NOT_RESOLVED');
    return;
  }
  assert.fail(`Expected TARGET_NOT_RESOLVED for "${changeDescription}"`);
}

function buildUnknownRepository(): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'devmind-live-sim-'));
  writeFile(root, 'src/userStore.ts', `
export function findUser(id: string) {
  return { id, name: 'Ada' };
}
`);
  writeFile(root, 'src/authFlow.ts', `
import { findUser } from './userStore';

export function login(userId: string) {
  const user = findUser(userId);
  return { token: 'token-' + user.id, user };
}
`);
  writeFile(root, 'src/httpRoutes.ts', `
import { Router } from 'express';
import { login } from './authFlow';

const router = Router();
router.post('/login', login);
export default router;
`);
  writeFile(root, 'src/Navbar.tsx', `
export function Navbar() {
  return <nav>Home</nav>;
}
`);
  writeFile(root, '__tests__/authFlow.test.ts', `
import { login } from '../src/authFlow';

test('login returns a token', () => {
  expect(login('u1').token).toContain('u1');
});
`);
  return root;
}

async function runTests() {
  const root = buildUnknownRepository();

  const renameUser = ImpactAnalyzer.analyzeChangeRequest(
    { changeDescription: 'Rename function findUser to lookupUser' },
    root
  );
  const changeNavbar = ImpactAnalyzer.analyzeChangeRequest(
    { changeDescription: 'Change the Navbar component' },
    root
  );

  assert.notStrictEqual(
    renameUser.target.id,
    changeNavbar.target.id,
    'Unrelated requests must not silently resolve to the same target.'
  );
  assert.strictEqual(renameUser.target.path, 'src/userStore.ts');
  assert.strictEqual(renameUser.target.name, 'findUser');
  assert(renameUser.blastRadius.directImpactFiles.includes('src/authFlow.ts'));
  assert(renameUser.blastRadius.indirectImpactFiles.includes('src/httpRoutes.ts'));
  assert(renameUser.blastRadius.affectedTests?.includes('__tests__/authFlow.test.ts') || renameUser.blastRadius.affectedTestsCount > 0);
  assert.strictEqual(changeNavbar.target.path, 'src/Navbar.tsx');
  assert.strictEqual(changeNavbar.target.name, 'Navbar');

  expectUnresolved(root, 'Rename function missingSymbol to somethingElse');
  expectUnresolved(root, 'Change file src/does-not-exist.ts');
  expectUnresolved(root, 'Apply a completely unrelated billing workflow change');

  writeFile(root, 'src/reportService.ts', `
export function generateReport() {
  return 'report';
}
`);
  writeFile(root, 'src/reportController.ts', `
import { generateReport } from './reportService';

export function getReport() {
  return generateReport();
}
`);

  const addedFile = ImpactAnalyzer.analyzeChangeRequest(
    { changeDescription: 'Rename function generateReport to buildReport' },
    root
  );
  assert.strictEqual(addedFile.target.path, 'src/reportService.ts');
  assert(addedFile.blastRadius.directImpactFiles.includes('src/reportController.ts'));

  writeFile(root, 'src/userStore.ts', `
export function lookupUser(id: string) {
  return { id, name: 'Ada' };
}
`);
  writeFile(root, 'src/authFlow.ts', `
import { lookupUser } from './userStore';

export function login(userId: string) {
  const user = lookupUser(userId);
  return { token: 'token-' + user.id, user };
}
`);

  expectUnresolved(root, 'Rename function findUser to lookupUser');
  const renamed = ImpactAnalyzer.analyzeChangeRequest(
    { changeDescription: 'Rename function lookupUser to findUser' },
    root
  );
  assert.strictEqual(renamed.target.name, 'lookupUser');

  writeFile(root, 'src/reportService.ts', `
export const reportVersion = 'v1';
`);
  expectUnresolved(root, 'Rename function generateReport to buildReport');

  console.log('--- LIVE CHANGE SIMULATOR ANTI-FAKE TEST REPORT ---');
  console.log(`Repository: ${root}`);
  console.log(`Request 1 target: ${renameUser.target.name} at ${renameUser.target.path}:${renameUser.target.line}`);
  console.log(`Request 1 direct dependencies: ${renameUser.directDependencies.join(', ') || 'none'}`);
  console.log(`Request 1 downstream callers: ${renameUser.downstreamCallers.map((item) => `${item.file}:${item.line}`).join(', ') || 'none'}`);
  console.log(`Request 1 affected files: ${[renameUser.target.path, ...renameUser.blastRadius.directImpactFiles, ...renameUser.blastRadius.indirectImpactFiles].join(', ')}`);
  console.log(`Request 1 affected routes: ${renameUser.blastRadius.affectedApis.join(', ') || 'none'}`);
  console.log(`Request 1 affected tests: ${renameUser.blastRadius.affectedTests.join(', ') || 'none'}`);
  console.log(`Request 1 traversal paths: ${renameUser.traversalPaths.map((item) => item.chain.join(' <- ')).join(' | ') || 'none'}`);
  console.log(`Request 1 risk inputs: ${JSON.stringify(renameUser.blastRadius)}`);
  console.log(`Request 2 target: ${changeNavbar.target.name} at ${changeNavbar.target.path}:${changeNavbar.target.line}`);
  console.log(`New file target after mutation: ${addedFile.target.name} at ${addedFile.target.path}:${addedFile.target.line}`);
  console.log(`Renamed symbol target after mutation: ${renamed.target.name} at ${renamed.target.path}:${renamed.target.line}`);
  console.log('--- LIVE CHANGE SIMULATOR TESTS PASSED ---');
}

runTests().catch((err) => {
  console.error('[FAIL] Live change simulator test error:', err);
  process.exit(1);
});
