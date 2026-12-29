import assert from 'assert';
import fs from 'fs';
import { analyzeFileChanges } from '../twin/impact/changeImpact.js';
import { ChangeImpactAnalysis } from '../twin/impact/types.js';
import { createRepository, edit } from './changeImpactFixture.js';

/** What happens beyond the code that names the changed function: files that stop loading, events, and honest gaps. */

const APP: Record<string, string> = {
  'package.json': '{\n  "type": "module",\n  "dependencies": {\n    "express": "^4.0.0",\n    "nanoid": "^5.0.0"\n  }\n}\n',
  'server/paths.ts': `import path from 'path';
import type { Settings } from './settings';

export const CACHE = path.join('data', 'cache.json');

export function cacheOf(name: string, settings: Settings) {
  return path.join(settings.folder, name);
}
`,
  'server/settings.ts': `export interface Settings {
  folder: string;
}
`,
  'server/scan.ts': `import { EventEmitter } from 'events';
import { nanoid } from 'nanoid';
import { CACHE } from './paths';

export const bus = new EventEmitter();

export function scan() {
  bus.emit('scan_done', { id: nanoid(), file: CACHE });
  bus.emit('error', new Error('demo'));
}
`,
  'server/routes.ts': `import { Router } from 'express';
import { scan } from './scan';

export const router = Router();
router.post('/scan', (_req, res) => {
  scan();
  res.json({ ok: true });
});
router.get(['/health', '/status'], (_req, res) => res.json({ ok: true }));
`,
  'server/index.ts': `import express from 'express';
import fs from 'fs';
import { router } from './routes';

const app = express();
app.use('/api', router);
app.listen(3000);
fs.createReadStream('x').on('error', () => console.log('stream'));
`,
  'web/listen.ts': `import { io } from 'socket.io-client';
const socket = io();

export function watchScans(show: (text: string) => void) {
  socket.on('scan_done', () => show('done'));
}
`,
  'web/status.ts': "export const status = () => fetch('/api/status');\n",
  'web/App.tsx': `import React, { lazy } from 'react';
import { watchScans } from './listen';
const Report = lazy(() => import('./Report'));

export function App() {
  watchScans(console.log);
  return <Report />;
}
`,
  'web/Report.tsx': `import React from 'react';
import './report.css';

export default function Report() {
  return <p className="report-title">Report</p>;
}
`,
  'web/report.css': `.report-title {
  color: red;
}
`,
  'db/schema.sql': 'CREATE TABLE scans (id int);\n',
  'old/broken.js': 'function broken( {\n',
  'tests/scan.test.ts': `import { it, expect } from 'vitest';
import { scan } from '../server/scan';

it('scans', () => {
  expect(scan()).toBeUndefined();
});
`,
};

const COMMONJS: Record<string, string> = {
  'package.json': '{\n  "dependencies": { "express": "^4.0.0" }\n}\n',
  'server.js': `const express = require('express');
const app = express();
app.use('/api/offers', require('./modules/offers'));
app.listen(3000);
`,
  'modules/offers/index.js': "module.exports = require('./offers.routes');\n",
  'modules/offers/offers.routes.js': `const express = require('express');
const service = require('./offers.service');
const router = express.Router();
router.get('/list', (req, res) => res.json(service.list()));
module.exports = router;
`,
  'modules/offers/offers.service.js': `let mailer = null;
try { mailer = require('../mailer'); } catch (error) { mailer = null; }

function list() {
  if (mailer) mailer.notify('listed');
  return [];
}

module.exports = { list };
`,
  'modules/mailer.js': `function notify(text) {
  console.log(text);
}

module.exports = { notify };
`,
  'web/offers.js': "export const loadOffers = () => fetch('/api/offers/list');\n",
};

const PYTHON: Record<string, string> = {
  'app/users.py': `def find_user(name):
    return {"name": name}


def count_users():
    return 3
`,
  'app/views.py': `from app.users import find_user, count_users


def show(name):
    return find_user(name)
`,
  'main.py': `from app import views

print(views.show("a"))
`,
};

const ids = (items: { entityId: string }[]) => items.map((item) => item.entityId).sort();
const files = (result: ChangeImpactAnalysis) => result.loadFailures.map((item) => item.file).sort();
const open = (result: ChangeImpactAnalysis) => result.limitations.filter((item) => item.open).map((item) => item.code);
const all = (result: ChangeImpactAnalysis) => [...result.direct, ...result.indirect];

const roots = new Map<Record<string, string>, string>();
function change(fixture: Record<string, string>, file: string, after: string | null | ((source: string) => string)): ChangeImpactAnalysis {
  if (!roots.has(fixture)) roots.set(fixture, createRepository(fixture));
  const before = fixture[file];
  const result = analyzeFileChanges(roots.get(fixture)!, [{ path: file, before, after: typeof after === 'function' ? after(before) : after }]);
  for (const item of all(result)) {
    assert.strictEqual(item.path.length, item.depth + 1, `complete path for ${item.entityId}`);
    assert(item.path.slice(0, -1).every((step) => step.via && step.via.line > 0), `every step of ${item.entityId} is proven`);
  }
  assert.strictEqual(new Set(ids(all(result))).size, all(result).length, 'nothing is listed twice');
  const nodes = new Set(result.graph.nodes.map((node) => node.id));
  for (const item of all(result)) for (const step of item.path) assert(nodes.has(step.entityId), `${step.entityId} is in the graph`);
  return result;
}
const removeLine = (line: number) => (source: string) => source.split('\n').filter((_, index) => index !== line - 1).join('\n');

const tests: [string, () => void][] = [
  ['removing one import that is used while the file loads stops the server, and the result says how', () => {
    const result = change(APP, 'server/paths.ts', removeLine(1));
    assert.strictEqual(result.status, 'complete');
    assert.deepStrictEqual(result.changedFiles[0].lines, [{ type: 'deleted', oldLine: 1, before: "import path from 'path';" }]);
    assert.deepStrictEqual(files(result), ['server/index.ts', 'server/paths.ts', 'server/routes.ts', 'server/scan.ts', 'tests/scan.test.ts']);
    const root = result.loadFailures.find((item) => item.file === 'server/paths.ts')!;
    assert.deepStrictEqual([root.kind, root.line], ['undefined-name', 4], 'the line is numbered as in the file on disk');
    const entry = result.loadFailures.find((item) => item.isEntry && !item.isTest)!;
    assert.deepStrictEqual(entry.chain, ['server/index.ts', 'server/routes.ts', 'server/scan.ts', 'server/paths.ts']);
    // `/health` has nothing to do with the change, but it is served by a process that no longer starts.
    const health = all(result).find((item) => item.name === 'GET /health')!;
    assert.deepStrictEqual([health.effect, health.unreachable, health.routePaths], ['breaking', true, ['/api/health', '/api/status']]);
    assert.strictEqual(all(result).find((item) => item.name === 'status')!.effect, 'breaking', 'the request to it fails');
    assert.deepStrictEqual(result.compilerFindings.map((item) => item.line), [4, 7]);
  }],
  ['a name that is only used inside a function breaks that function, not the file', () => {
    const result = change(APP, 'server/scan.ts', removeLine(2));
    assert.deepStrictEqual(result.compilerFindings.map((item) => [item.line, item.code]), [[8, 'TS2304']]);
    assert.deepStrictEqual(result.loadFailures, []);
    assert.strictEqual(all(result).find((item) => item.name === 'scan')!.effect, 'breaking');
  }],
  ['code that listens for an event is affected by the code that sends it', () => {
    const result = change(APP, 'server/scan.ts', (source) => edit(source, "'scan_done', {", "'scan_done', { ok: true,"));
    assert.strictEqual(result.status, 'complete');
    const listener = all(result).find((item) => item.name === 'watchScans')!;
    assert.deepStrictEqual([listener.path[0].via!.kind, listener.path[0].via!.line], ['EVENT', 5]);
    assert(all(result).some((item) => item.name === 'App'));
    assert(!all(result).some((item) => item.name.includes('createReadStream')), 'the error event of a stream is not the one sent here');
  }],
  ['a line that starts to send an event reaches whoever already waits for it', () => {
    const silent = { ...APP, 'server/scan.ts': edit(APP['server/scan.ts'], "'scan_done'", "'other'") };
    const result = change(silent, 'server/scan.ts', (source) => edit(source, "'other'", "'scan_done'"));
    assert(all(result).some((item) => item.name === 'watchScans'));
  }],
  ['removing a whole file: static importers fail, lazy ones only when used, type importers never', () => {
    const report = change(APP, 'web/Report.tsx', null);
    assert.deepStrictEqual(report.loadFailures, [], 'App still starts');
    assert(all(report).some((item) => item.name === 'Report' && item.file === 'web/App.tsx' && item.effect === 'breaking'));

    const settings = change(APP, 'server/settings.ts', null);
    assert.deepStrictEqual(settings.loadFailures, [], 'a type is gone at runtime anyway');
    assert(settings.compilerFindings.some((item) => item.file === 'server/paths.ts' && item.code === 'TS2307'));

    const scan = change(APP, 'server/scan.ts', null);
    assert.deepStrictEqual(files(scan), ['server/index.ts', 'server/routes.ts', 'tests/scan.test.ts']);
    assert.deepStrictEqual(scan.affectedApis.map((item) => item.routePaths![0]).sort(), ['/api/health', '/api/scan']);
    assert(scan.affectedTests.length === 1 && scan.affectedTests[0].effect === 'breaking');
    assert(all(scan).some((item) => item.name === 'watchScans'), 'the event is never sent again');
  }],
  ['removing a stylesheet stops the file that imports it', () => {
    const result = change(APP, 'web/report.css', null);
    assert.deepStrictEqual(files(result), ['web/Report.tsx']);
  }],
  ['an edit that breaks the syntax is a result, not a gap', () => {
    const result = change(APP, 'server/scan.ts', (source) => edit(source, 'export function scan() {\n', ''));
    assert.strictEqual(result.status, 'complete');
    assert.deepStrictEqual(result.changedEntities.map((item) => item.name), ['scan'], 'only what was edited is called changed');
    assert.strictEqual(result.compilerFindings[0].code, 'Syntax error');
    assert.deepStrictEqual(files(result), ['server/index.ts', 'server/routes.ts', 'server/scan.ts', 'tests/scan.test.ts']);
  }],
  ['a line replaced by another line is compared as such', () => {
    const wrong = change(APP, 'server/scan.ts', (source) => edit(source, "import { CACHE } from './paths';", "import { CACHES } from './paths';"));
    assert.deepStrictEqual(wrong.changedFiles[0].lines.map((line) => [line.type, line.oldLine, line.newLine]), [['modified', 3, 3]]);
    assert.strictEqual(wrong.loadFailures[0].kind, 'missing-export');
    assert(wrong.compilerFindings.every((item) => item.line !== 3 || item.isNewLine));

    const missing = change(APP, 'server/scan.ts', (source) => edit(source, './paths', './nowhere'));
    assert.deepStrictEqual([missing.loadFailures[0].kind, missing.loadFailures[0].file], ['missing-file', 'server/scan.ts']);

    const builtIn = change(APP, 'server/scan.ts', (source) => edit(source, "import { nanoid } from 'nanoid';", "import { randomUUID as nanoid } from 'crypto';"));
    assert.deepStrictEqual([builtIn.loadFailures, builtIn.compilerFindings], [[], []], 'a built-in module needs no package');
  }],
  ['a section pasted over another one: names that are now declared twice stop the file', () => {
    const lines = APP['server/routes.ts'].split('\n');
    const result = change(APP, 'server/routes.ts', [...lines.slice(0, 8), lines[3], ...lines.slice(9)].join('\n'));
    assert.strictEqual(result.loadFailures.find((item) => item.file === 'server/routes.ts')!.kind, 'syntax');
    assert(files(result).includes('server/index.ts'));
  }],
  ['moving code can break it although no code changed', () => {
    const lines = APP['server/routes.ts'].split('\n');
    const moved = [...lines.slice(0, 3), lines[8], ...lines.slice(3, 8), ...lines.slice(9)].join('\n');
    const result = change(APP, 'server/routes.ts', moved);
    assert.strictEqual(result.semanticChange, true);
    assert.strictEqual(result.loadFailures.find((item) => item.file === 'server/routes.ts')!.kind, 'undefined-name');
  }],
  ['a package removed from package.json stops the files that import it', () => {
    const result = change(APP, 'package.json', (source) => edit(source, ',\n    "nanoid": "^5.0.0"', ''));
    assert.strictEqual(result.loadFailures.find((item) => item.file === 'server/scan.ts')!.kind, 'missing-package');
    assert(result.loadFailures.some((item) => item.file === 'server/index.ts' && item.isEntry));
  }],
  ['files that have nothing to do with the change are no reason to call the result incomplete', () => {
    const result = change(APP, 'server/routes.ts', (source) => edit(source, 'ok: true });\n});', 'ok: false });\n});'));
    assert.deepStrictEqual(open(result), []);
    const mentioned = { ...APP, 'old/broken.js': "require('../server/routes');\nfunction broken( {\n" };
    assert.deepStrictEqual(open(change(mentioned, 'server/routes.ts', (source) => edit(source, 'ok: true });\n});', 'ok: false });\n});'))), ['PARSE_ERROR']);
  }],
  ['a computed import only counts when it can load the changed file', () => {
    const dynamic = { ...APP, 'web/locale.ts': 'export const load = (name: string) => import(`./locales/${name}.ts`);\n', 'web/locales/de.ts': "export default 'Hallo';\n" };
    assert.deepStrictEqual(open(change(dynamic, 'web/locales/de.ts', "export default 'Tag';\n")), ['DYNAMIC_IMPORT']);
    assert.deepStrictEqual(open(change(dynamic, 'web/listen.ts', removeLine(5))), []);
  }],
  ['CommonJS: routers behind an index file are mounted, and a module loaded in try/catch is followed', () => {
    const result = change(COMMONJS, 'modules/offers/offers.service.js', (source) => edit(source, 'return [];', 'return [1];'));
    assert.strictEqual(result.status, 'complete');
    assert.deepStrictEqual(result.affectedApis.map((item) => item.routePaths), [['/api/offers/list']]);
    assert(all(result).some((item) => item.name === 'loadOffers'));

    const notify = change(COMMONJS, 'modules/mailer.js', (source) => edit(source, 'console.log(text)', 'console.log(text, 1)'));
    assert.deepStrictEqual(ids(notify.direct), ['modules/offers/offers.service.js#list']);

    const gone = change(COMMONJS, 'modules/mailer.js', null);
    assert.deepStrictEqual(gone.loadFailures, [], 'the missing file is caught');
    const service = change(COMMONJS, 'modules/offers/offers.service.js', null);
    assert.deepStrictEqual(service.loadFailures.find((item) => item.isEntry)!.chain, ['server.js', 'modules/offers/index.js', 'modules/offers/offers.routes.js', 'modules/offers/offers.service.js']);
  }],
  ['Python: a removed function stops the files that import it by name, a broken indent stops the file', () => {
    const removed = change(PYTHON, 'app/users.py', (source) => edit(source, 'def count_users():\n    return 3\n', ''));
    assert.deepStrictEqual(removed.loadFailures.map((item) => [item.file, item.kind]), [['app/views.py', 'missing-export'], ['main.py', 'imports-broken-file']]);
    const broken = change(PYTHON, 'app/users.py', removeLine(2));
    assert.deepStrictEqual([broken.compilerFindings[0].code, broken.compilerFindings[0].line], ['Syntax error', 1]);
    assert.deepStrictEqual(files(broken), ['app/users.py', 'app/views.py', 'main.py']);
  }],
];

let failed = 0;
for (const [name, test] of tests) {
  try {
    test();
    console.log(`[PASS] ${name}`);
  } catch (error) {
    failed++;
    console.log(`[FAIL] ${name}\n    ${(error as Error).stack?.split('\n').slice(0, 14).join('\n    ')}`);
  }
}
for (const root of roots.values()) fs.rmSync(root, { recursive: true, force: true });
console.log(`\n${tests.length - failed}/${tests.length} change consequence tests passed.`);
if (failed > 0) process.exit(1);
