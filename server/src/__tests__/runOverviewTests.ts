import assert from 'assert';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { buildOverview } from '../overview/buildOverview.js';
import { SAMPLE_FILES, SAMPLE_NAME, sampleHistory } from '../overview/sampleProject.js';
import type { CheckId, CommitHistory, ProjectOverview } from '../overview/types.js';

const roots: string[] = [];
const project = (files: Record<string, string>): string => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'devmind-overview-'));
  roots.push(root);
  for (const [file, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), text);
  }
  return root;
};
const overview = (files: Record<string, string>, history: CommitHistory = { commits: [] }) =>
  buildOverview(project(files), { name: 'demo', fullName: 'me/demo', url: null, branch: 'main', scannedAt: '', isSample: false, history });

const sampleReport = () =>
  buildOverview(project(SAMPLE_FILES), { name: SAMPLE_NAME, fullName: SAMPLE_NAME, url: null, branch: 'main', scannedAt: '', isSample: true, history: sampleHistory() });

/** The stations of a feature, in order. */
const way = ({ featureMap }: ProjectOverview, name: string) =>
  featureMap.features.find((feature) => feature.name === name)!.stations.map((part) => featureMap.stations.find((station) => station.part === part)!).map((station) => `${station.kind} ${station.name}`);
const stoppedBy = ({ featureMap }: ProjectOverview, file: string) =>
  featureMap.features.flatMap((feature) => feature.uses).filter((use) => use.needs.includes(featureMap.parts.indexOf(file))).map((use) => `${use.method} ${use.path}`).sort();

const check = ({ health }: ProjectOverview, id: CheckId) => health.checks.find((item) => item.id === id)!;
const whats = (report: ProjectOverview) => check(report, 'risky').places.map((place) => place.text);
/** Small, tested and without anything to complain about. */
const CLEAN = {
  'package.json': '{ "scripts": { "test": "vitest", "lint": "oxlint" }, "devDependencies": { "oxlint": "1", "vitest": "3" } }',
  'package-lock.json': '{}',
  '.gitignore': 'node_modules\n',
  '.github/workflows/test.yml': 'on: push\n',
  'README.md': `# Prices\n\n${'Adds up prices for the shop. '.repeat(5)}\n`,
  'src/price.ts': 'export const total = (prices: number[]) => {\n  return prices.reduce((sum, price) => sum + price, 0);\n};\n',
  'src/main.ts': "import { total } from './price';\nexport const run = () => total([1, 2]);\nrun();\n",
  'src/main.test.ts': "import { run } from './main';\ntest('adds', () => {\n  expect(run()).toBe(3);\n});\n",
};

const SECRET = 'q8Zr41LmX7pTw93KcVbN';
const API = {
  'package.json': '{ "dependencies": { "express": "4", "mongoose": "8" } }',
  'models/User.js': "const mongoose = require('mongoose');\nconst schema = new mongoose.Schema({ email: String });\nmodule.exports = mongoose.model('User', schema);\n",
  'middleware/auth.js': 'function requireAuth(req, res, next) {\n  next();\n}\nmodule.exports = requireAuth;\n',
  'controllers/users.js': "const User = require('../models/User');\nexports.getMe = async (req, res) => {\n  res.json(await User.findById(req.userId));\n};\n",
  'routes/index.js': "const router = require('express').Router();\nconst requireAuth = require('../middleware/auth');\nconst { getMe } = require('../controllers/users');\nrouter.get('/me', requireAuth, getMe);\nmodule.exports = router;\n",
  'server.js': "const express = require('express');\nconst app = express();\napp.use('/api', require('./routes'));\napp.listen(3000);\n",
};

const tests: [string, () => void][] = [
  ['the sample goes through the same analysis and shows every part of the page', () => {
    const sample = sampleReport();
    const real = overview(API);
    assert.deepStrictEqual(Object.keys(sample), Object.keys(real));
    assert.ok(sample.isSample && !real.isSample);
    assert.strictEqual(sample.readiness.length, sample.featureMap.features.length + 1, 'every feature, and what they share');
    assert.ok(sample.map.hasHistory);
    assert.strictEqual(sample.quiz.length, 5);
    assert.deepStrictEqual(way(sample, 'Orders'), [
      'screen CheckoutPage', 'screen OrdersPage', 'client client', 'endpoint orderRoutes', 'check requireAuth', 'code orderController', 'code orderService', 'data Order', 'data Book',
    ]);
    assert.ok(sample.riskyFiles.length > 0);
    for (const { path: file, reasons } of sample.riskyFiles) assert.ok(SAMPLE_FILES[file] && reasons.length >= 2, file);
    for (const item of [...sample.readiness.flatMap((feature) => feature.checks), ...sample.health.checks].flatMap((check) => check.places)) assert.ok(item.file in SAMPLE_FILES, item.file);
  }],
  ['a CommonJS model is called by its file name', () => {
    assert.deepStrictEqual(way(overview(API), 'Account'), ['endpoint routes/index', 'check auth', 'code users', 'data User']);
  }],
  ['breaking a file stops exactly the requests that run it', () => {
    const sample = sampleReport();
    assert.deepStrictEqual(stoppedBy(sample, 'server/middleware/requireAuth.ts'), ['GET /api/orders', 'POST /api/orders']);
    assert.deepStrictEqual(stoppedBy(sample, 'server/services/bookService.ts'), ['GET /api/books', 'GET /api/books/:id', 'POST /api/books/:id/restock']);
    assert.deepStrictEqual(stoppedBy(sample, 'src/pages/CheckoutPage.tsx'), ['POST /api/orders'], 'other pages still open');
    const client = stoppedBy(sample, 'src/api/client.ts');
    assert.ok(client.includes('GET /api/books') && !client.includes('POST /api/books/:id/restock'), 'no screen sends the restock request');
  }],
  ['endpoints: checked, checked in their own code, open on purpose, and open', () => {
    const routes = (middle: string, extra = '') => ({
      ...API,
      'routes/index.js': `const router = require('express').Router();\nconst requireAuth = require('../middleware/auth');\nconst { getMe } = require('../controllers/users');\n${extra}router.post('/notes'${middle}, getMe);\nrouter.post('/login', getMe);\nmodule.exports = router;\n`,
    });
    const access = (files: Record<string, string>) => Object.fromEntries(overview(files).featureMap.features.flatMap((feature) => feature.uses).map((use) => [use.path, use.access]));
    // getMe reads req.userId, so take a handler that does not.
    const plain = { 'controllers/users.js': "const User = require('../models/User');\nexports.getMe = async (req, res) => {\n  res.json(await User.create(req.body));\n};\n" };
    assert.deepStrictEqual(access({ ...routes(', requireAuth'), ...plain }), { '/api/notes': 'checked', '/api/login': 'public' });
    assert.strictEqual(access({ ...routes(', signedIn', 'const signedIn = [requireAuth];\n'), ...plain })['/api/notes'], 'checked');
    assert.strictEqual(access(routes(''))['/api/notes'], 'inside');
    assert.strictEqual(access({ ...routes(''), ...plain })['/api/notes'], 'open');
    assert.strictEqual(access({ ...routes(', optionalAuth', 'const optionalAuth = (req, res, next) => next();\n'), ...plain })['/api/notes'], 'open');
    const signIn = sampleReport().featureMap.features.find((feature) => feature.name === 'Sign in')!;
    assert.ok(signIn.uses.every((use) => use.access === 'public'), 'a router called authRoutes is no check');
    assert.strictEqual(check(overview({ ...routes(''), ...plain }), 'access').places[0].text, 'POST /api/notes');
    const wholeApi = { ...routes(''), ...plain, 'server.js': "const express = require('express');\nconst requireAuth = require('./middleware/auth');\nconst app = express();\napp.use('/api', requireAuth, require('./routes'));\napp.listen(3000);\n" };
    assert.strictEqual(access(wholeApi)['/api/notes'], 'checked');
    assert.strictEqual(access({ ...routes('', 'router.use(requireAuth);\n'), ...plain })['/api/notes'], 'checked');
  }],
  ['every quiz answer is right and the other options are wrong', () => {
    const sample = sampleReport();
    const answer = (start: string) => {
      const question = sample.quiz.find((item) => item.question.startsWith(start))!;
      return { right: question.options[question.answer], wrong: question.options.filter((_, index) => index !== question.answer) };
    };
    const uses = sample.featureMap.features.flatMap((feature) => feature.uses);
    const breaks = (file: string) => sample.featureMap.features.filter((feature) => feature.uses.some((use) => use.needs.includes(sample.featureMap.parts.indexOf(file)))).length;
    const worst = answer('Which of these files breaks');
    assert.ok(worst.wrong.every((file) => breaks(file) < breaks(worst.right)));
    const open = answer('Which of these can be called');
    const accessOf = (label: string) => uses.find((use) => `${use.method} ${use.path}` === label)!.access;
    assert.strictEqual(accessOf(open.right), 'open');
    assert.ok(open.wrong.every((label) => accessOf(label) === 'checked'));
    assert.strictEqual(answer('Which screen').right, 'CheckoutPage');
    for (const { options } of sample.quiz) assert.strictEqual(new Set(options).size, options.length);
  }],
  ['the architecture shows both sides, the data, and only links that exist', () => {
    const { architecture } = sampleReport();
    assert.deepStrictEqual(architecture.layers.map((layer) => layer.id), ['screens', 'components', 'client', 'endpoints', 'checks', 'logic', 'data', 'programs']);
    const boxes = new Set(architecture.layers.flatMap((layer) => layer.boxes.map((box) => box.id)));
    assert.ok(architecture.links.every((link) => boxes.has(link.from) && boxes.has(link.to)));
    assert.deepStrictEqual(architecture.links.filter((link) => link.requests).map((link) => [link.from, link.to]), [['client:0', 'endpoints:0']]);
    const orders = architecture.tables.find((table) => table.name === 'Order')!;
    assert.deepStrictEqual(orders.links, [{ to: 'User', many: false }, { to: 'OrderItem', many: true }]);
    assert.deepStrictEqual(architecture.screens.find((screen) => screen.path === '/checkout')!.requests, ['POST /api/orders']);
    assert.deepStrictEqual(architecture.settings.map((setting) => setting.name), ['DATABASE_URL', 'JWT_SECRET', 'PORT']);
  }],
  ['an outside service is linked to the code that uses it, and only when something does', () => {
    const { architecture } = overview({ ...API, 'package.json': '{ "dependencies": { "express": "4", "stripe": "1", "nodemailer": "6" } }', 'controllers/pay.js': "const stripe = require('stripe')(process.env.STRIPE_KEY);\nexports.pay = () => stripe.charges.create({});\n" });
    const services = architecture.layers.find((layer) => layer.id === 'services')!;
    assert.deepStrictEqual(services.boxes.map((box) => [box.name, box.files]), [['Stripe', ['Payments']]]);
    assert.strictEqual(architecture.links.filter((link) => link.to === services.boxes[0].id).length, 1);
  }],
  ['tables written in plain SQL are found with their links', () => {
    const { architecture } = overview({
      'package.json': '{ "dependencies": { "express": "4", "pg": "8" } }',
      'models/Team.js': "const mongoose = require('mongoose');\nmodule.exports = mongoose.model('Coach', new mongoose.Schema({ name: String }));\n",
      'old.sql': 'CREATE TABLE coaches_x (id INT);\nCREATE TABLE coachs (id INT);\n',
      'db.js': "const { Pool } = require('pg');\nconst pool = new Pool();\nmodule.exports.setup = () => pool.query(`\n  CREATE TABLE IF NOT EXISTS teams (id SERIAL PRIMARY KEY, name TEXT NOT NULL);\n  CREATE TABLE players (id SERIAL, team_id INT REFERENCES teams(id), price NUMERIC(10, 2), PRIMARY KEY (id));\n`);\n",
    });
    assert.deepStrictEqual(architecture.tables.map((table) => [table.name, table.fields.map((field) => field.name), table.links.map((link) => link.to)]), [
      ['Coach', ['name'], []], ['teams', ['id', 'name'], []], ['players', ['id', 'team_id', 'price'], ['teams']], ['coaches_x', ['id'], []],
    ]);
    const data = architecture.layers.find((layer) => layer.id === 'data')!;
    assert.strictEqual(data.boxes[0].name, 'PostgreSQL');
    assert.ok(architecture.links.some((link) => link.to === 'data:0'));
  }],
  ['without an API the lines are the screens, and a wrapper is not a screen', () => {
    const page = (name: string) => `export const ${name} = () => <main>${name}</main>;\n`;
    const { featureMap, architecture } = overview({
      'package.json': '{ "dependencies": { "react": "19", "react-router-dom": "7" } }',
      'src/pages/Home.jsx': page('Home'),
      'src/pages/Team.jsx': page('Team'),
      'src/ProtectedRoute.jsx': 'export const ProtectedRoute = ({ children }) => <div>{children}</div>;\n',
      'src/App.jsx': "import { Routes, Route } from 'react-router-dom';\nimport { Home } from './pages/Home';\nimport { Team } from './pages/Team';\nimport { ProtectedRoute } from './ProtectedRoute';\nexport const App = () => (\n  <Routes>\n    <Route path=\"/\" element={<Home />} />\n    <Route path=\"/team\" element={<ProtectedRoute><Team /></ProtectedRoute>} />\n  </Routes>\n);\n",
    });
    assert.strictEqual(featureMap.source, 'screens');
    assert.deepStrictEqual(featureMap.features.map((feature) => feature.name).sort(), ['Home', 'Team']);
    const needs = (name: string) => featureMap.features.find((feature) => feature.name === name)!.uses[0].needs.map((part) => featureMap.parts[part]);
    assert.ok(needs('Home').includes('src/pages/Home.jsx') && !needs('Home').includes('src/pages/Team.jsx'));
    assert.deepStrictEqual(architecture.screens.map((screen) => [screen.path, screen.component, screen.guard]), [['/', 'Home', null], ['/team', 'Team', 'ProtectedRoute']]);
  }],
  ['a password in the code is found, hidden, and costs points until it is gone', () => {
    const config = (value: string) => ({ ...API, 'config.js': `module.exports = { jwtSecret: ${value} };\n`, 'server.js': `${API['server.js']}require('./config');\n` });
    const before = overview(config(`'${SECRET}'`));
    const after = overview(config('process.env.JWT_SECRET'));
    assert.deepStrictEqual(check(before, 'secrets').places.map(({ file, line }) => [file, line]), [['config.js', 1]]);
    assert.ok(!JSON.stringify(before).includes(SECRET), 'the value must not leave the server');
    assert.ok(before.health.score! < after.health.score!);
    assert.strictEqual(check(after, 'secrets').status, 'good');
  }],
  ['settings about passwords and values in tests are not secrets', () => {
    const report = overview({
      ...API,
      'hash.js': "const PASSWORD_ALGORITHM = 'pbkdf2_sha256_v2';\nconst passwordField = 'user-password-1';\nmodule.exports = { PASSWORD_ALGORITHM, passwordField };\n",
      'testing/login_test.js': `const password = '${SECRET}';\nrequire('../server');\n`,
    });
    assert.strictEqual(check(report, 'secrets').status, 'good');
  }],
  ['a script in testing/ is a test, not an unused file', () => {
    const report = overview({ ...API, 'testing/smoke_test.js': "const { getMe } = require('../controllers/users');\ngetMe({}, { json() {} });\n" });
    assert.ok(!report.map.files.some((file) => file.path.startsWith('testing/')));
    assert.strictEqual(report.facts.find((fact) => fact.label === 'Test files')!.value, 1);
    assert.strictEqual(report.map.files.find((file) => file.path === 'controllers/users.js')!.tested, true);
    assert.strictEqual(report.map.files.find((file) => file.path === 'middleware/auth.js')!.tested, false);
  }],
  ['without code there is no score', () => {
    const { health, readiness, featureMap, quiz, architecture, map } = overview({ 'README.md': '# Notes\n', 'notes/a.txt': 'hello\n' });
    assert.deepStrictEqual([health.score, health.grade, health.checks.length], [null, null, 0]);
    assert.deepStrictEqual([readiness.length, featureMap.features.length, quiz.length, architecture.layers.length, map.files.length], [0, 0, 0, 0, 0]);
  }],
  ['unused and long files are named with their size', () => {
    const report = overview({ ...API, 'utils/old.js': 'exports.old = () => {\n  return 1;\n};\n' });
    assert.deepStrictEqual(check(report, 'unused').places.map(({ file, text }) => [file, text]), [['utils/old.js', '3 lines']]);
    const long = `${API['routes/index.js']}${'work();\n'.repeat(420)}`;
    assert.deepStrictEqual(check(overview({ ...API, 'routes/index.js': long }), 'size').places.map(({ file, text }) => [file, text]), [['routes/index.js', '425 lines']]);
  }],
  ['import loops: real ones are reported with proof, type imports are not', () => {
    const files = (keyword: string) => ({
      'src/a.ts': "import { b } from './b';\nexport type A = string;\nexport const a = () => b();\n",
      'src/b.ts': `import ${keyword} { A } from './a';\nexport const b = (): A => 'x';\nexport const other = () => 1;\n`,
      'src/main.ts': "import { a } from './a';\na();\n",
    });
    assert.strictEqual(check(overview(files('type')), 'loops').status, 'good');
    const value = { ...files('type'), 'src/b.ts': "import { a } from './a';\nexport const b = (): string => (Math.random() > 2 ? a() : 'x');\n" };
    assert.deepStrictEqual(check(overview(value), 'loops').places, [{ file: 'src/a.ts', line: 1, text: 'a.ts > b.ts > a.ts' }]);
  }],
  ['few commits say nothing about what changes often', () => {
    const commit = { hash: 'a', message: 'x', author: 'Mira', date: new Date().toISOString(), files: ['server.js'] };
    assert.strictEqual(overview(API, { commits: [commit] }).map.files[0].changes, null);
    const often = overview(API, { commits: Array(6).fill(commit) }).map.files.find((file) => file.path === 'server.js')!;
    assert.strictEqual(often.changes, 6);
  }],
  ['a clean project gets full points, grade A and a go', () => {
    const { health, readiness } = overview(CLEAN);
    assert.deepStrictEqual(health.checks.filter((item) => item.status !== 'none' && item.points !== item.maxPoints), []);
    assert.deepStrictEqual([health.score, health.grade, health.verdict!.decision, ...readiness.map((feature) => feature.state)], [100, 'A', 'go', 'go']);
    assert.strictEqual(health.checks.reduce((sum, item) => sum + item.maxPoints, 0), 100);
    assert.strictEqual(health.checks.find((item) => item.id === 'access')!.status, 'none', 'no endpoints, so nothing to protect');
  }],
  ['a serious problem limits the grade, however good the rest is', () => {
    const secret = overview({ ...CLEAN, 'src/main.ts': `${CLEAN['src/main.ts']}export const jwtSecret = '${SECRET}';\n` }).health;
    assert.ok(secret.score! >= 85 && secret.scoreGrade === 'A');
    assert.deepStrictEqual([secret.grade, secret.verdict!.decision], ['C', 'stop']);
    assert.match(secret.verdict!.reasons[0], /main\.ts/);
    const { 'src/main.test.ts': _, ...untested } = CLEAN;
    const noTests = overview(untested).health;
    assert.deepStrictEqual([noTests.scoreGrade, noTests.grade, noTests.verdict!.decision], ['B', 'C', 'careful']);
    const demo = overview({ ...CLEAN, 'src/demoUser.ts': `export const password = '${SECRET}';\n`, 'src/main.ts': `${CLEAN['src/main.ts']}import './demoUser';\n` }).health;
    assert.ok(demo.score! < 100 && demo.verdict!.decision !== 'stop', 'the password of a demo user');
    const open = overview({ ...API, 'routes/index.js': "const router = require('express').Router();\nconst User = require('../models/User');\nrouter.delete('/users/:id', async (req, res) => { res.json(await User.deleteOne({ _id: req.params.id })); });\nmodule.exports = router;\n" }).health;
    assert.ok(open.verdict!.reasons.some((reason) => reason.includes('DELETE /api/users/:id')));
  }],
  ['dangerous code is found, and the safe way to write it is not', () => {
    const run = (code: string) => overview({ ...API, 'risk.js': code, 'server.js': `${API['server.js']}require('./risk');\n` });
    const sql = (query: string) => `exports.find = (db, req) => {\n  const id = req.params.id;\n  return db.query(${query});\n};\n`;
    const pasted = run(sql('`SELECT * FROM users WHERE id = ${id}`'));
    assert.deepStrictEqual(whats(pasted), ['Values are pasted into a database query']);
    assert.strictEqual(pasted.health.verdict!.decision, 'stop');
    for (const safe of ["'SELECT * FROM users WHERE id = $1', [id]", '`SELECT * FROM users LIMIT ${LIMIT}`', '`SELECT * FROM users WHERE id = $${1}`, [id]', '`SELECT * FROM users WHERE id IN (${[id].map(() => \'?\').join()})`']) {
      assert.deepStrictEqual(whats(run(sql(safe))), [], safe);
    }
    const shell = (command: string) => whats(run(`const { execSync } = require('child_process');\nexports.go = (name) => execSync(${command});\n`));
    assert.strictEqual(shell('`git clone ${name}`').length, 1);
    assert.strictEqual(shell("'git status'").length + shell('`kill-port ${env.PORT}`').length, 0);
    assert.strictEqual(whats(run("const crypto = require('crypto');\nexports.hashPassword = (password) => crypto.createHash('sha256').update(password).digest('hex');\n")).length, 1);
    assert.strictEqual(whats(run("const crypto = require('crypto');\nexports.fileKey = (text) => crypto.createHash('sha256').update(text).digest('hex');\n")).length, 0);
    assert.strictEqual(whats(run('exports.resetToken = () => {\n  const token = Math.random().toString(36);\n  return token;\n};\n')).length, 1);
    assert.strictEqual(whats(run('exports.dice = () => {\n  const eyes = Math.random() * 6;\n  return eyes;\n};\n')).length, 0);
    const python = overview({ 'app.py': 'import os\n\ndef find(cursor, name):\n    cursor.execute(f"SELECT * FROM users WHERE name = {name}")\n\ndef safe(cursor, name):\n    cursor.execute("SELECT * FROM users WHERE name = %s", (name,))\n' });
    assert.deepStrictEqual(check(python, 'risky').places.map((place) => place.line), [4]);
  }],
  ['errors: what nobody handles is counted, what somebody handles is not', () => {
    const errors = (files: Record<string, string>) => check(overview({ ...API, ...files }), 'errors');
    assert.match(errors({}).measured, /^1 of 1 place /);
    assert.strictEqual(errors({ 'package.json': '{ "dependencies": { "express": "5", "mongoose": "8" } }' }).status, 'none', 'Express 5 answers by itself');
    const caught = "const User = require('../models/User');\nexports.getMe = async (req, res, next) => {\n  try {\n    res.json(await User.findById(req.userId));\n  } catch (error) {\n    next(error);\n  }\n};\n";
    assert.strictEqual(errors({ 'controllers/users.js': caught }).status, 'good');
    assert.strictEqual(errors({ 'controllers/users.js': caught.replace('next(error);', '') }).places.length, 1);
    assert.strictEqual(errors({ 'controllers/users.js': caught.replace('next(error);', '// the client went away') }).status, 'good', 'a comment says why');
    const wrapped = "const router = require('express').Router();\nconst asyncHandler = require('express-async-handler');\nconst { getMe } = require('../controllers/users');\nrouter.get('/me', asyncHandler(getMe));\nmodule.exports = router;\n";
    assert.strictEqual(errors({ 'routes/index.js': wrapped }).status, 'good');
    const python = (error: string) => errors({ 'tool.py': `def read(path):\n    try:\n        return open(path)\n    except ${error}:\n        pass\n` }).places.length;
    assert.deepStrictEqual([python('Exception'), python('FileNotFoundError')], [2, 1]);
  }],
  ['long, branched and copied code is found', () => {
    const branched = (count: number) => `export const pick = (n: number) => {\n${Array.from({ length: count }, (_, index) => `  if (n === ${index}) return ${index * 3};\n`).join('')}  return 0;\n};\n`;
    const withFile = (file: string, code: string) => overview({ ...CLEAN, [file]: code, 'src/main.ts': `${CLEAN['src/main.ts']}import './${file.split('/')[1].split('.')[0]}';\n` });
    assert.strictEqual(check(withFile('src/pick.ts', branched(10)), 'complexity').status, 'good');
    assert.match(check(withFile('src/pick.ts', branched(20)), 'complexity').places[0].text!, /^pick, 23 lines, 21 ways through$/);
    const block = Array.from({ length: 9 }, (_, index) => `  const value${index} = readFromStore('setting-${index}', ${index});\n`).join('');
    const copied = check(withFile('src/copy.ts', `export const one = () => {\n${block}};\n// again\nexport const two = () => {\n${block.replace('  const', '    const')}};\n`), 'copies');
    assert.deepStrictEqual(copied.places.map(({ file, line }) => [file, line]), [['src/copy.ts', 14]]);
    assert.strictEqual(check(withFile('src/copy.ts', `export const one = () => {\n${block}};\n`), 'copies').status, 'good');
  }],
  ['packages: unused and missing ones, and words that only look like one', () => {
    const report = overview({
      ...CLEAN,
      'package.json': '{ "scripts": { "test": "vitest" }, "dependencies": {\n"left-pad": "1",\n"zod": "3" }, "devDependencies": { "oxlint": "1" } }',
      'src/main.ts': "import { z } from 'zod';\nimport dayjs from 'dayjs';\nimport fs from 'fs';\nexport type Mood = 'calm' | 'loud';\nexport function show(side = 'right') {\n  return [z, dayjs, fs, side];\n}\nshow();\n",
    });
    assert.deepStrictEqual(check(report, 'packages').places.map(({ file, line, text }) => [file, line, text]), [
      ['package.json', 2, 'left-pad is installed but not used'],
      ['src/main.ts', 2, 'dayjs is used but not listed'],
    ]);
  }],
  ['leftovers and setup', () => {
    const main = `${CLEAN['src/main.ts']}console.log('here');\nconsole.log('Server is running');\n// TODO remove\n// const old = run();\n// This returns the total;\n`;
    assert.deepStrictEqual(check(overview({ ...CLEAN, 'src/main.ts': main }), 'leftovers').places.map((place) => place.line), [4, 6, 7]);
    const { '.gitignore': _, 'package-lock.json': __, ...bare } = CLEAN;
    assert.strictEqual(check(overview(bare), 'setup').measured, 'Missing: a .gitignore and a lock file');
  }],
  ['a feature is ready when nothing in its own code speaks against it', () => {
    const area = (name: string, handler: string) => ({
      [`controllers/${name}.js`]: `const User = require('../models/User');\nexports.save${name} = async (req, res) => {\n${handler}};\n`,
      [`routes/${name}.js`]: `const router = require('express').Router();\nconst requireAuth = require('../middleware/auth');\nconst { save${name} } = require('../controllers/${name}');\nrouter.post('/', requireAuth, save${name});\nmodule.exports = router;\n`,
      [`tests/${name}.test.js`]: `require('../server');\nconst { save${name} } = require('../controllers/${name}');\nconst router = require('../routes/${name}');\ntest('saves', () => save${name}({}, {}));\n`,
    });
    const names = ['books', 'orders', 'notes', 'users'];
    const handled = '  try {\n    res.json(await User.create(req.body));\n  } catch (error) {\n    res.status(500).end();\n  }\n';
    const { 'routes/index.js': _account, 'controllers/users.js': _me, ...basis } = API;
    const files: Record<string, string> = {
      ...basis,
      ...Object.assign({}, ...names.map((name) => area(name, handled))),
      'server.js': `const express = require('express');\nconst app = express();\n${names.map((name) => `app.use('/api/${name}', require('./routes/${name}'));\n`).join('')}app.listen(3000);\n`,
    };
    const rows = (changes: Record<string, string>) => {
      const { readiness } = overview({ ...files, ...changes });
      return Object.fromEntries(readiness.map((row) => [row.name, { state: row.state, problems: row.checks.filter((item) => item.state === 'bad' || item.state === 'warning').map((item) => item.id), checks: row.checks, isShared: row.isShared }]));
    };
    const states = (changes: Record<string, string>) => Object.fromEntries(Object.entries(rows(changes)).filter(([, row]) => !row.isShared).map(([name, row]) => [name, row.state]));
    const ready = { Books: 'go', Orders: 'go', Notes: 'go', Users: 'go' };
    assert.deepStrictEqual(states({}), ready);

    // A problem belongs to the feature that runs it, and to no other.
    const { 'tests/notes.test.js': _, ...noNotesTest } = files;
    const untested = overview(noNotesTest).readiness.find((row) => row.name === 'Notes')!;
    assert.deepStrictEqual([untested.state, untested.checks.find((item) => item.id === 'tests')!.state], ['careful', 'bad']);
    assert.deepStrictEqual(rows({ 'controllers/orders.js': files['controllers/orders.js'].replace('res.status(500).end();', '') }).Orders.problems, ['errors']);
    assert.deepStrictEqual(states({ 'controllers/orders.js': files['controllers/orders.js'].replace('res.status(500).end();', '') }), { ...ready, Orders: 'careful' });
    const open = files['routes/users.js'].replace("post('/', requireAuth,", "delete('/:id',");
    assert.deepStrictEqual(states({ 'routes/users.js': open }), { ...ready, Users: 'stop' });
    assert.deepStrictEqual(states({ 'routes/users.js': open.replace('delete', 'post') }), { ...ready, Users: 'careful' });
    const evil = rows({ 'controllers/books.js': files['controllers/books.js'].replace('res.json(', 'eval(req.body.code);\n    res.json(') });
    assert.deepStrictEqual([evil.Books.state, evil.Orders.state], ['stop', 'go']);
    assert.ok(evil.Books.checks.find((item) => item.id === 'danger')!.places[0].fix);

    // What most of them run through is listed once.
    const auth = rows({ 'middleware/auth.js': "function requireAuth(req, res, next) {\n  eval(req.headers.code);\n  next();\n}\nmodule.exports = requireAuth;\n" });
    assert.deepStrictEqual([auth['Code most features share'].state, auth.Books.state, auth.Users.state], ['stop', 'go', 'go']);
  }],
];

let failed = 0;
for (const [name, run] of tests) {
  try {
    run();
    console.log(`  ✓ ${name}`);
  } catch (error) {
    failed++;
    console.error(`  ✗ ${name}\n`, error);
  }
}
roots.forEach((root) => fs.rmSync(root, { recursive: true, force: true }));
console.log(failed ? `${failed} of ${tests.length} failed` : `All ${tests.length} overview tests passed`);
process.exit(failed ? 1 : 0);
