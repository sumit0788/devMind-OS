import assert from 'assert';
import type { Scenario } from './runChangeImpactTests.js';

/** Language and framework shapes that name-based analysis typically gets wrong. */

const COMMONJS_MONGOOSE = {
  'models/User.js': `const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  email: { type: String, required: true },
  nickname: String,
});

userSchema.pre('save', function (next) {
  next();
});

module.exports = mongoose.model('User', userSchema);
`,
  'services/account.js': `const User = require('../models/User');

async function findAccount(email) {
  return User.findOne({ email });
}

async function countAccounts() {
  return User.countDocuments({});
}

const describeAccount = async (email) => {
  const account = await findAccount(email);
  return account.nickname;
};

module.exports = { findAccount, countAccounts, describeAccount };
`,
  'controllers/account.js': `const accounts = require('../services/account');

exports.show = async (req, res) => {
  res.json({ nickname: await accounts.describeAccount(req.params.email) });
};

exports.count = async (req, res) => {
  res.json({ count: await accounts.countAccounts() });
};
`,
  'routes.js': `const router = require('express').Router();
const { show } = require('./controllers/account');
const controller = require('./controllers/account');

router.get('/accounts/:email', show);
router.get('/count', controller.count);
module.exports = router;
`,
  'server.js': `const express = require('express');
const app = express();
app.use('/api', require('./routes'));
app.listen(3000);
`,
  'public/client.js': `export async function loadAccount(email) {
  const response = await fetch(\`/api/accounts/\${email}?full=1\`);
  return response.json();
}
`,
};

const REACT_CONTEXT = {
  'src/AuthContext.jsx': `import React, { createContext, useContext, useState } from 'react';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const login = (name) => setUser({ name });
  const logout = () => setUser(null);
  return <AuthContext.Provider value={{ user, login, logout }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
`,
  'src/LogoutButton.jsx': `import { useAuth } from './AuthContext';

export function LogoutButton() {
  const { logout } = useAuth();
  return <button onClick={logout}>Log out</button>;
}
`,
  'src/LoginButton.jsx': `import { useAuth } from './AuthContext';

export function LoginButton() {
  const auth = useAuth();
  return <button onClick={() => auth.login('a')}>Log in</button>;
}
`,
  'src/App.jsx': `import { Route } from 'react-router-dom';
import { AuthProvider } from './AuthContext';
import { LogoutButton } from './LogoutButton';

export function App() {
  return (
    <AuthProvider>
      <Route path="/bye" element={<LogoutButton />} />
    </AuthProvider>
  );
}
`,
};

const CLASSES = {
  'tsconfig.json': '{ "compilerOptions": { "baseUrl": ".", "paths": { "@core/*": ["src/core/*"] } } }',
  'src/core/repository.ts': `export interface Repository {
  load(id: string): string;
  save(id: string): void;
}
`,
  'src/core/sqlRepository.ts': `import { Repository } from './repository';

export class SqlRepository implements Repository {
  load(id: string): string {
    return 'sql:' + id;
  }
  save(id: string): void {}
}
`,
  'src/core/index.ts': `export * from './repository';
export { SqlRepository as DefaultRepository } from './sqlRepository';
export { helper } from './helper';
`,
  'src/core/helper.ts': `export function helper(input: number): number {
  return input + 1;
}
`,
  'src/service.ts': `import { Repository, DefaultRepository } from '@core/index';

export class Service {
  constructor(private repository: Repository) {}
  read(id: string) {
    return this.repository.load(id);
  }
  write(id: string) {
    this.repository.save(id);
  }
}

export function createService() {
  return new Service(new DefaultRepository());
}
`,
  'src/main.ts': `import { createService } from './service';
import { helper as increment } from '@core/index';

export function main() {
  return createService().read('1');
}

export function shadow() {
  const helper = (value: number) => value;
  return helper(1);
}

export function useHelper() {
  return increment(1);
}
`,
  // Mutual recursion.
  'src/cycle.ts': `export function isEven(n: number): boolean {
  return n === 0 ? true : isOdd(n - 1);
}

export function isOdd(n: number): boolean {
  return n === 0 ? false : isEven(n - 1);
}

export function parity(n: number) {
  return isEven(n) ? 'even' : 'odd';
}
`,
};

const CLOSURES_AND_TYPES = {
  'src/types.ts': `export interface Profile {
  id: string;
  title: string;
}

export interface Unrelated {
  title: string;
}
`,
  'src/profile.ts': `import type { Profile, Unrelated } from './types';

export function titleOf(profile: Profile) {
  return profile.title;
}

export function idOf(profile: Profile) {
  return profile.id;
}

export function unrelatedTitle(item: Unrelated) {
  return item.title;
}

export function makeProfile(): Profile {
  return { id: '1', title: 'x' };
}

export function caller(profile: Profile) {
  return titleOf(profile);
}
`,
  'src/counter.ts': `let total = 0;

export function increase(by: number) {
  total += by;
}

export function readTotal() {
  return total;
}

export function outer(start: number) {
  const limit = start * 2;
  const label = 'limit';
  const isBelow = (value: number) => value < limit;
  const describe = () => label;
  return { isBelow, describe };
}
`,
  'src/notify.ts': `export async function notify(message: string) {
  console.log(message);
}

export async function saveAll() {
  await notify('saved');
  return 1;
}

export async function run() {
  return saveAll();
}
`,
  'src/notify.test.ts': `import { it, vi, expect } from 'vitest';
import { saveAll } from './notifyUser';

vi.mock('./notify');

it('saves', async () => {
  expect(await saveAll()).toBe(1);
});
`,
  'src/notifyUser.ts': `import { notify } from './notify';

export async function saveAll() {
  await notify('x');
  return 1;
}
`,
};

const PYTHON = {
  'api/users.py': `from flask import Blueprint

users = Blueprint("users", __name__, url_prefix="/api/users")


def load(user_id):
    return {"id": user_id}


@users.route("/<user_id>")
def show(user_id):
    return load(user_id)
`,
  'web/users.js': `const BASE = window.location.origin;

export const showUser = async (id) => (await fetch(\`\${BASE}/api/users/\${id}\`)).json();
`,
  'ml/preprocess.py': `import re

LIMIT = 10


def clean(text, lower=True):
    # strip markup
    text = re.sub("<.*?>", "", text)
    return text[:LIMIT]


def unused():
    return clean.__name__
`,
  'ml/model.py': `from preprocess import clean


class Model:
    def predict(self, text):
        return self.score(clean(text))

    def score(self, text):
        return len(text)
`,
  'ml/api.py': `from flask import Flask
from model import Model

app = Flask(__name__)
model = Model()


def run_model(text):
    return Model().predict(text)


@app.route("/predict", methods=["POST"])
def predict():
    return {"score": run_model("x")}
`,
  'web/client.js': `export async function predictScore(text) {
  const response = await fetch('http://localhost:5000/predict', { method: 'POST', body: text });
  return response.json();
}
`,
};

const APP_SETTINGS: Record<string, string> = {
  'app.js': `const express = require('express');
const EventEmitter = require('events');
const { publish, health } = require('./handlers');

const app = express();
const bus = new EventEmitter();
app.set('bus', bus);
app.use(express.json());
app.post('/publish', publish);
app.get('/health', health);
bus.on('done', () => console.log('done'));

module.exports = app;
`,
  'handlers.js': `function publish(req, res) {
  req.app.get('bus').emit('done');
  res.json({ ok: true });
}

function health(req, res) {
  res.json({ up: true });
}

module.exports = { publish, health };
`,
};

const WEB_ASSETS: Record<string, string> = {
  'package.json': `{
  "name": "shop",
  "dependencies": {
    "dayjs": "^1.11.0",
    "left-pad": "^1.3.0"
  }
}
`,
  'index.html': `<html>
  <link rel="icon" href="/logo.svg" />
  <script type="module" src="/src/main.tsx"></script>
</html>
`,
  'public/logo.svg': '<svg></svg>\n',
  'src/main.tsx': `import './theme.css';
import { Card } from './Card';

export const App = () => <Card tone="info" />;
`,
  'src/Card.tsx': `import dayjs from 'dayjs';
import labels from './labels.json';

export function Card({ tone }: { tone: string }) {
  return <section className={\`card card-\${tone}\`}>{labels.title} {today()}</section>;
}

export function Logo() {
  return <img src="/logo.svg" alt="card" />;
}

export function today() {
  return dayjs().format('YYYY');
}
`,
  'src/labels.json': '{ "title": "Hello" }\n',
  'src/theme.css': `:root {
  --accent: red;
}

body {
  margin: 0;
}

@media (min-width: 600px) {
  .card {
    color: var(--accent);
    padding: 4px;
  }
}

.unused {
  color: blue;
}
`,
};

const CARD_RULE = 'src/theme.css#@media (min-width: 600px) .card';

export const SHAPES: Scenario[] = [
  {
    name: 'CSS: one declaration removed from a class used by one component',
    files: WEB_ASSETS,
    file: 'src/theme.css',
    edits: [['    padding: 4px;\n', '']],
    changed: [{ entity: CARD_RULE, change: 'body', line: 12 }],
    direct: ['src/Card.tsx#Card'],
    indirect: ['src/main.tsx#App'],
  },
  {
    name: 'CSS: several lines removed (a whole rule and a custom property)',
    files: WEB_ASSETS,
    file: 'src/theme.css',
    edits: [
      [':root {\n  --accent: red;\n}\n\n', ''],
      ['.unused {\n  color: blue;\n}\n', ''],
    ],
    changed: [
      { entity: 'src/theme.css#:root', change: 'deleted' },
      { entity: 'src/theme.css#.unused', change: 'deleted' },
    ],
    direct: [CARD_RULE, 'src/main.tsx#import ./theme.css'],
    indirect: ['src/Card.tsx#Card', 'src/main.tsx#App'],
    check: (result) => assert(result.limitations.some((item) => item.code === 'USED_BY_TOOLS' && item.locations!.length === 1), 'the rule without users is pointed out'),
  },
  {
    name: 'package.json: dependency removed',
    files: WEB_ASSETS,
    file: 'package.json',
    edits: [['    "dayjs": "^1.11.0",\n', '']],
    changed: [{ entity: 'package.json#dayjs', change: 'deleted' }],
    direct: ['src/Card.tsx#import dayjs'],
    indirect: ['src/Card.tsx#today', 'src/Card.tsx#Card', 'src/main.tsx#App', 'index.html#<module>'],
    breaking: ['src/Card.tsx#import dayjs', 'src/Card.tsx#today', 'src/Card.tsx#Card', 'src/main.tsx#App', 'index.html#<module>'],
  },
  {
    name: 'package.json: last entry removed; the comma before it is not a change',
    files: WEB_ASSETS,
    file: 'package.json',
    edits: [['"^1.11.0",\n    "left-pad": "^1.3.0"', '"^1.11.0"']],
    changed: [{ entity: 'package.json#left-pad', change: 'deleted' }],
    direct: [],
    indirect: [],
  },
  {
    name: 'JSON file read by a component',
    files: WEB_ASSETS,
    file: 'src/labels.json',
    edits: [['Hello', 'Welcome']],
    changed: [{ entity: 'src/labels.json#<module>', change: 'body' }],
    direct: ['src/Card.tsx#import ./labels.json'],
    indirect: ['src/Card.tsx#Card', 'src/main.tsx#App'],
  },
  {
    name: 'Public file referenced by URL from HTML and JSX',
    files: WEB_ASSETS,
    file: 'public/logo.svg',
    edits: [['<svg>', '<svg width="8">']],
    changed: [{ entity: 'public/logo.svg#<module>', change: 'body' }],
    direct: ['index.html#<module>', 'src/Card.tsx#Logo'],
    indirect: [],
  },
  {
    name: 'Several lines removed from one file: an import and part of a function',
    files: WEB_ASSETS,
    file: 'src/Card.tsx',
    edits: [
      ["import dayjs from 'dayjs';\n", ''],
      ["\nexport function Logo() {\n  return <img src=\"/logo.svg\" alt=\"card\" />;\n}\n", ''],
    ],
    changed: [
      { entity: 'src/Card.tsx#import dayjs', change: 'deleted' },
      { entity: 'src/Card.tsx#Logo', change: 'deleted' },
    ],
    direct: ['src/Card.tsx#today'],
    indirect: ['src/Card.tsx#Card', 'src/main.tsx#App'],
    breaking: ['src/Card.tsx#today'],
  },
  {
    name: 'Express: app.set() reaches the readers of that setting, not every route',
    files: APP_SETTINGS,
    file: 'app.js',
    edits: [["app.set('bus', bus);", "app.set('bus', null);"]],
    changed: [{ entity: "app.js#app.set('bus', bus);", change: 'body' }],
    direct: ['handlers.js#publish'],
    // `publish` sends the event that this listener waits for.
    indirect: ['app.js#POST /publish', "app.js#bus.on('done', () => console.log('done'));"],
  },
  {
    name: 'Express: a new app.set() reaches code that already read the setting',
    files: { ...APP_SETTINGS, 'app.js': APP_SETTINGS['app.js'].replace("app.set('bus', bus);\n", '') },
    file: 'app.js',
    edits: [['app.use(express.json());', "app.set('bus', bus);\napp.use(express.json());"]],
    changed: [{ entity: "app.js#app.set('bus', bus);", change: 'added' }],
    direct: ['handlers.js#publish'],
    indirect: ['app.js#POST /publish', "app.js#bus.on('done', () => console.log('done'));"],
  },
  {
    name: 'Changing a listener does not affect other users of the emitter',
    files: APP_SETTINGS,
    file: 'app.js',
    edits: [["console.log('done')", "console.log('finished')"]],
    changed: [{ entity: "app.js#bus.on('done', () => console.log('done'));", change: 'body' }],
    direct: [],
    indirect: [],
  },
  {
    name: 'CommonJS: function behind module.exports and require()',
    files: COMMONJS_MONGOOSE,
    file: 'services/account.js',
    edits: [['return account.nickname;', 'return account.nickname || email;']],
    changed: [{ entity: 'services/account.js#describeAccount', change: 'body' }],
    direct: ['controllers/account.js#show'],
    indirect: ['routes.js#GET /accounts/:email', 'public/client.js#loadAccount'],
    check: (result) => assert.deepStrictEqual(result.affectedApis[0].routePaths, ['/api/accounts/:email']),
  },
  {
    name: 'Mongoose: schema field used in a query',
    files: COMMONJS_MONGOOSE,
    file: 'models/User.js',
    edits: [['email: { type: String, required: true }', 'mail: { type: String, required: true }']],
    changed: [{ entity: 'models/User.js#userSchema.email', change: 'renamed' }],
    direct: ['services/account.js#findAccount'],
    indirect: ['services/account.js#describeAccount', 'controllers/account.js#show', 'routes.js#GET /accounts/:email', 'public/client.js#loadAccount'],
    breaking: ['services/account.js#findAccount'],
  },
  {
    name: 'Mongoose: field read from a record returned by another function',
    files: COMMONJS_MONGOOSE,
    file: 'models/User.js',
    edits: [['nickname: String', 'nickname: Number']],
    changed: [{ entity: 'models/User.js#userSchema.nickname', change: 'type' }],
    direct: ['services/account.js#describeAccount', 'services/account.js#findAccount'],
    indirect: ['controllers/account.js#show', 'routes.js#GET /accounts/:email', 'public/client.js#loadAccount'],
  },
  {
    name: 'React context: only consumers of the changed value',
    files: REACT_CONTEXT,
    file: 'src/AuthContext.jsx',
    edits: [['const logout = () => setUser(null);', 'const logout = () => setUser(undefined);']],
    changed: [{ entity: 'src/AuthContext.jsx#AuthProvider.logout', change: 'body' }],
    direct: ['src/AuthContext.jsx#AuthProvider', 'src/LogoutButton.jsx#LogoutButton'],
    indirect: ['src/App.jsx#App', 'src/App.jsx#App.page /bye'],
  },
  {
    name: 'Interface dispatch, constructor injection, barrel re-export and tsconfig path alias',
    files: CLASSES,
    file: 'src/core/sqlRepository.ts',
    edits: [["return 'sql:' + id;", "return 'db:' + id;"]],
    changed: [{ entity: 'src/core/sqlRepository.ts#SqlRepository.load', change: 'body' }],
    direct: ['src/core/repository.ts#Repository.load'],
    indirect: ['src/service.ts#Service.read', 'src/main.ts#main'],
  },
  {
    name: 'Aliased import through a barrel; a shadowing local of the same name is not affected',
    files: CLASSES,
    file: 'src/core/helper.ts',
    edits: [['return input + 1;', 'return input + 2;']],
    changed: [{ entity: 'src/core/helper.ts#helper', change: 'body' }],
    direct: ['src/main.ts#useHelper'],
    indirect: [],
  },
  {
    name: 'Circular calls terminate without duplicates',
    files: CLASSES,
    file: 'src/cycle.ts',
    edits: [['return n === 0 ? true : isOdd(n - 1);', 'return n <= 0 ? true : isOdd(n - 1);']],
    changed: [{ entity: 'src/cycle.ts#isEven', change: 'body' }],
    direct: ['src/cycle.ts#isOdd', 'src/cycle.ts#parity'],
    indirect: [],
  },
  {
    name: 'Interface field: same-named field of another interface and callers are not affected',
    files: CLOSURES_AND_TYPES,
    file: 'src/types.ts',
    edits: [['  id: string;\n  title: string;', '  id: string;\n  heading: string;']],
    changed: [{ entity: 'src/types.ts#Profile.title', change: 'renamed' }],
    direct: ['src/profile.ts#titleOf', 'src/profile.ts#makeProfile'],
    indirect: [],
    breaking: ['src/profile.ts#titleOf', 'src/profile.ts#makeProfile'],
    check: (result) => assert.strictEqual(result.compilerFindings.length, 2),
  },
  {
    name: 'Required interface field added: objects of that type stop compiling',
    files: CLOSURES_AND_TYPES,
    file: 'src/types.ts',
    edits: [['  id: string;\n  title: string;', '  id: string;\n  createdAt: number;\n  title: string;']],
    changed: [{ entity: 'src/types.ts#Profile.createdAt', change: 'added' }],
    direct: ['src/profile.ts#makeProfile'],
    indirect: [],
    breaking: ['src/profile.ts#makeProfile'],
  },
  {
    name: 'Shared mutable variable: readers of a value written elsewhere',
    files: CLOSURES_AND_TYPES,
    file: 'src/counter.ts',
    edits: [['total += by;', 'total += by * 2;']],
    changed: [{ entity: 'src/counter.ts#increase', change: 'body' }],
    direct: ['src/counter.ts#total'],
    indirect: ['src/counter.ts#readTotal'],
  },
  {
    name: 'Closure: only the nested function that captures the changed local',
    files: CLOSURES_AND_TYPES,
    file: 'src/counter.ts',
    edits: [['const limit = start * 2;', 'const limit = start * 3;']],
    changed: [{ entity: 'src/counter.ts#outer', change: 'body' }],
    direct: ['src/counter.ts#outer.isBelow'],
    indirect: [],
  },
  {
    name: 'Discarded result lowers confidence; a test that mocks the module is reported as blind',
    files: CLOSURES_AND_TYPES,
    file: 'src/notify.ts',
    edits: [['console.log(message);', 'console.warn(message);']],
    changed: [{ entity: 'src/notify.ts#notify', change: 'body' }],
    direct: ['src/notify.ts#saveAll', 'src/notifyUser.ts#saveAll'],
    indirect: ['src/notify.ts#run'],
    check(result) {
      assert.strictEqual(result.indirect[0].confidence, 'low');
      assert(result.limitations.some((item) => item.code === 'MOCKED_DEPENDENCY' && item.locations?.[0].file === 'src/notify.test.ts'));
    },
  },
  {
    name: 'Python: function through imports, self calls and a Flask route to a JavaScript client',
    files: PYTHON,
    file: 'ml/preprocess.py',
    edits: [['    return text[:LIMIT]', '    return text[:LIMIT].strip()']],
    changed: [{ entity: 'ml/preprocess.py#clean', change: 'body' }],
    direct: ['ml/preprocess.py#unused', 'ml/model.py#Model.predict'],
    indirect: [],
    // `Model().predict(...)` is a call on an instance: not resolvable without types, so it must be declared, not guessed.
    check: (result) => assert(result.limitations.some((item) => item.code === 'HEURISTIC_LANGUAGE')),
  },
  {
    name: 'Python: handler behind a Flask route',
    files: PYTHON,
    file: 'ml/api.py',
    edits: [['    return Model().predict(text)', '    return Model().predict(text) + 1']],
    changed: [{ entity: 'ml/api.py#run_model', change: 'body' }],
    direct: ['ml/api.py#predict'],
    indirect: ['ml/api.py#POST /predict', 'web/client.js#predictScore'],
  },
  {
    name: 'Python: Blueprint prefix',
    files: PYTHON,
    file: 'api/users.py',
    edits: [['    return {"id": user_id}', '    return {"id": int(user_id)}']],
    changed: [{ entity: 'api/users.py#load', change: 'body' }],
    direct: ['api/users.py#show'],
    indirect: ['api/users.py#GET /<user_id>', 'web/users.js#showUser'],
  },
  {
    name: 'Python: comment only',
    files: PYTHON,
    file: 'ml/preprocess.py',
    edits: [['# strip markup', '# remove tags']],
    changed: [],
    direct: [],
    indirect: [],
  },
];
