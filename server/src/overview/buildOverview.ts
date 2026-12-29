import path from 'path';
import { getRepositoryGraph } from '../twin/impact/repositoryGraph.js';
import { GraphStore } from '../twin/impact/graphStore.js';
import {
  PYTHON_EXTENSIONS,
  PRISMA_EXTENSIONS,
  TS_EXTENSIONS,
  UNSUPPORTED_EXTENSIONS,
  git,
  isGitRoot,
  isSecretFile,
  isTestFile,
  readText,
} from '../twin/impact/sourceFiles.js';
import { CodeEntity, EdgeKind } from '../twin/impact/types.js';
import { checkPackages, checkSetup, findCopies, findUnhandled, readCode } from './codeFacts.js';
import { LARGE_FILE_LINES, isHard, judgeHealth } from './health.js';
import { judgeReadiness } from './readiness.js';
import { listOf, plural } from './format.js';
import { describeArchitecture } from './architecture.js';
import { findFeatures, isDataModel, runner } from './features.js';
import { makeQuiz } from './quiz.js';
import { findSecrets } from './secrets.js';
import {
  CommitHistory,
  Evidence,
  MapFile,
  RiskyFile,
  OVERVIEW_VERSION,
  ProjectOverview,
} from './types.js';

export interface ProjectIdentity {
  name: string;
  fullName: string;
  url: string | null;
  branch: string;
  scannedAt: string;
  isSample: boolean;
  /** Only for projects without a git checkout. */
  history?: CommitHistory;
}

const MAX_MAP_FILES = 240;
const COMMITS_READ = 50;
/** With fewer commits, "changed most often" says nothing. */
const COMMITS_FOR_CHANGES = 5;

const LOGIC_KINDS = new Set(['function', 'component', 'hook', 'method', 'route', 'middleware']);
/** Edges that mean "this file needs that file". Route mounting points the other way round. */
const USE_EDGES = new Set<EdgeKind>(['IMPORTS_MODULE', 'CALLS', 'INSTANTIATES', 'RENDERS', 'READS', 'REFERENCES', 'EXTENDS', 'QUERIES', 'TYPE_REF']);

const CONFIG_FILE = /\.config\.[cm]?[jt]s$|\.d\.ts$|(^|\/)(?:migrations?|\.storybook)\//i;
const STARTED_BY_TOOLS = /(^|\/)(?:index|main|app|server|manage|wsgi|asgi|setup|conftest|__init__|run|cli|sw|service-worker|worker|seed)\.[^/]+$|(^|\/)(?:scripts?|bin|migrations?|seeds?|prisma|public|static|examples?|notebooks?)\//i;
const NOT_WORTH_A_TEST = /mock|fixture|constants?\.|(^|\/)types?[./]/i;
const FILE_ROUTED_FRAMEWORKS = ['next', 'nuxt', 'gatsby', '@remix-run/react', 'expo-router', 'astro', '@sveltejs/kit'];

const KNOWN_TECHNOLOGIES: [string, string][] = [
  ['next', 'Next.js'], ['react', 'React'], ['vue', 'Vue'], ['svelte', 'Svelte'], ['@angular/core', 'Angular'], ['react-native', 'React Native'],
  ['express', 'Express'], ['fastify', 'Fastify'], ['@nestjs/core', 'NestJS'], ['koa', 'Koa'], ['hono', 'Hono'],
  ['django', 'Django'], ['flask', 'Flask'], ['fastapi', 'FastAPI'],
  ['@prisma/client', 'Prisma'], ['mongoose', 'MongoDB'], ['mongodb', 'MongoDB'], ['pg', 'PostgreSQL'], ['mysql2', 'MySQL'], ['sqlalchemy', 'SQLAlchemy'], ['flask-sqlalchemy', 'SQLAlchemy'],
  ['@supabase/supabase-js', 'Supabase'], ['firebase', 'Firebase'], ['redis', 'Redis'], ['ioredis', 'Redis'],
  ['socket.io', 'Socket.IO'], ['tailwindcss', 'Tailwind CSS'], ['vite', 'Vite'], ['jsonwebtoken', 'JWT'], ['passport', 'Passport'], ['stripe', 'Stripe'],
  ['tensorflow', 'TensorFlow'], ['torch', 'PyTorch'], ['scikit-learn', 'scikit-learn'], ['pandas', 'pandas'],
  ['jest', 'Jest'], ['vitest', 'Vitest'], ['pytest', 'pytest'], ['@playwright/test', 'Playwright'],
];
/** The entries above that say what kind of project this is. */
const FRAMEWORKS = new Set(['Next.js', 'React', 'Vue', 'Svelte', 'Angular', 'React Native', 'Express', 'Fastify', 'NestJS', 'Koa', 'Hono', 'Django', 'Flask', 'FastAPI']);

const lineCount = (text: string) => (text ? text.replace(/\n$/, '').split('\n').length : 0);

export function buildOverview(root: string, project: ProjectIdentity): ProjectOverview {
  const { graph } = getRepositoryGraph(root);
  const store = graph.store;
  const texts = new Map<string, string>();
  for (const file of graph.files) {
    if (!isSecretFile(file) && !/(^|\/)(?:package-lock\.json|yarn\.lock|pnpm-lock\.yaml)$/.test(file)) texts.set(file, readText(path.join(root, file)));
  }

  const isSource = (file: string) => TS_EXTENSIONS.test(file) || PYTHON_EXTENSIONS.test(file);
  const kindsIn = (file: string) => (store.entitiesByFile.get(file) || []).filter((entity) => LOGIC_KINDS.has(entity.kind));
  const sources = graph.files.filter((file) => isSource(file) && !isTestFile(file) && !CONFIG_FILE.test(file));
  const logicFiles = sources.filter((file) => kindsIn(file).length > 0);
  const testFiles = graph.files.filter((file) => isSource(file) && isTestFile(file));
  const lines = new Map([...texts].map(([file, text]) => [file, lineCount(text)]));

  const packages = readPackages(texts);
  const users = findUsers(store);
  const run = runner(store);
  /** Files whose functions a test runs. */
  const testedCode = run(testFiles.flatMap((file) => store.entitiesByFile.get(file) || [])).filter((entity) => LOGIC_KINDS.has(entity.kind));
  const tested = new Set(testedCode.map((entity) => entity.file));
  const loops = findImportLoops(store);
  const secrets = findSecrets(texts, isTestFile);
  const envFiles = graph.files.filter((file) => isSecretFile(file) && !/(^|\/)(?:fixtures?|examples?|samples?|__tests__|tests?)\//.test(file));
  const largeFiles = sources.filter((file) => lines.get(file)! > LARGE_FILE_LINES).sort((a, b) => lines.get(b)! - lines.get(a)!);
  const fileRouted = FILE_ROUTED_FRAMEWORKS.some((name) => packages.has(name));
  const unused = logicFiles.filter(
    (file) =>
      !users.get(file)?.size &&
      !hasOutsideUser(store, file) &&
      !STARTED_BY_TOOLS.test(file) &&
      !(fileRouted && /(^|\/)(?:pages|app|api|routes|layouts)\//.test(file)) &&
      !/__name__\s*==/.test(texts.get(file) || '')
  );

  const { featureMap, runs } = findFeatures(
    store,
    texts,
    logicFiles.filter((file) => !users.get(file)?.size)
  );
  const architecture = describeArchitecture(store, graph.files, texts, lines, packages, featureMap);

  // ---- Health ----
  const weight = (file: string) => users.get(file)!.size * Math.min(lines.get(file)!, LARGE_FILE_LINES);
  const untested = logicFiles
    .filter((file) => !tested.has(file) && (users.get(file)?.size || 0) > 0 && !NOT_WORTH_A_TEST.test(file))
    .sort((a, b) => weight(b) - weight(a))
    .map((file) => ({ file, users: users.get(file)!.size }));
  const codeFacts = readCode(graph, sources, texts);
  // A line that holds a password is only ever shown masked.
  const masked = new Map(secrets.map((item) => [`${item.file}:${item.line}`, item.text!]));
  for (const place of [...codeFacts.risky, ...codeFacts.silentCatches, ...codeFacts.leftovers]) place.text = masked.get(`${place.file}:${place.line}`) ?? place.text;
  const guarded = featureMap.features.flatMap((feature) => feature.uses).filter((use) => use.access !== 'public' && use.access !== null && (use.writes || /(^|\/)admin(\/|$)/i.test(use.path)));
  const errors = findUnhandled(store, texts, packages);
  const health = judgeHealth({
    lines,
    sources,
    logicFiles,
    testFiles,
    tested,
    secrets,
    envFiles,
    guarded,
    facts: codeFacts,
    unhandled: errors,
    largeFiles,
    copies: findCopies(sources.filter((file) => !NOT_WORTH_A_TEST.test(file)), texts),
    loops,
    unused,
    packages: checkPackages(graph.files, texts),
    setup: checkSetup(graph.files, texts, packages),
    untested,
  });
  const readiness =
    health.score === null
      ? []
      : judgeReadiness({
          store,
          features: featureMap.features,
          runs,
          parts: featureMap.parts,
          tested: new Set(testedCode.map((entity) => entity.id)),
          risky: codeFacts.risky,
          secrets,
          unhandled: [...errors.unhandled, ...codeFacts.silentCatches],
          guarded,
        });

  // ---- History ----
  const history = project.history ?? readHistory(root);
  const hasHistory = history.commits.filter((commit) => commit.files.length > 0).length >= COMMITS_FOR_CHANGES;
  const changes = new Map<string, number>();
  for (const commit of history.commits) for (const file of commit.files) changes.set(file, (changes.get(file) || 0) + 1);

  // ---- Map ----
  const mapped = graph.files
    .filter((file) => texts.has(file) && !isTestFile(file) && !CONFIG_FILE.test(file) && (isSource(file) || PRISMA_EXTENSIONS.test(file) || UNSUPPORTED_EXTENSIONS.test(file)) && lines.get(file)! > 0)
    .sort((a, b) => lines.get(b)! - lines.get(a)!);
  const mapFiles: MapFile[] = mapped.slice(0, MAX_MAP_FILES).map((file) => {
    const readable = !UNSUPPORTED_EXTENSIONS.test(file);
    const usedBy = [...(users.get(file) || [])].sort();
    return {
      path: file,
      lines: lines.get(file)!,
      usedBy: readable ? usedBy.length : null,
      users: usedBy.slice(0, 5),
      tested: logicFiles.includes(file) ? tested.has(file) : null,
      changes: hasHistory ? changes.get(file) || 0 : null,
      contains: namesIn(store, file),
    };
  });

  // ---- Files where a mistake is likely, spreads far and is noticed late ----
  const riskyFiles: RiskyFile[] = mapFiles
    .filter((file) => file.tested !== null)
    .map((file) => {
      const hard = codeFacts.parts.filter((part) => part.file === file.path && isHard(part)).length;
      const usedBy = file.usedBy ?? 0;
      const changed = file.changes ?? 0;
      const reasons = [
        ...(usedBy >= 4 ? [`${usedBy} files need it`] : []),
        ...(file.tested ? [] : ['no test runs it']),
        ...(file.lines > LARGE_FILE_LINES ? [plural(file.lines, 'line')] : []),
        ...(hard > 0 ? [plural(hard, 'hard function')] : []),
        ...(changed >= 4 ? [`changed ${changed} times lately`] : []),
      ];
      const risk = (1 + Math.min(usedBy, 20) / 5) * (1 + Math.min(file.lines, 1200) / 400) * (file.tested ? 1 : 1.6) * (1 + Math.min(changed, 20) / 10) * (1 + Math.min(hard, 4) / 2);
      return { path: file.path, usedBy, reasons, risk };
    })
    // One reason alone is normal.
    .filter((file) => file.reasons.length >= 2 && !NOT_WORTH_A_TEST.test(file.path))
    .sort((a, b) => b.risk - a.risk)
    .slice(0, 6)
    .map(({ path: file, usedBy, reasons }) => ({ path: file, usedBy, reasons }));

  const entities = [...store.entities.values()].filter((entity) => !isTestFile(entity.file));
  const screens = screenCount(entities);
  const facts = { screens, endpoints: entities.filter((entity) => entity.kind === 'route').length, models: entities.filter(isDataModel).length };
  const stack = [...new Set(KNOWN_TECHNOLOGIES.filter(([name]) => packages.has(name)).map(([, label]) => label))];

  const unsupported = new Map<string, number>();
  for (const file of graph.unsupportedFiles) {
    const extension = path.posix.extname(file).slice(1);
    unsupported.set(extension, (unsupported.get(extension) || 0) + 1);
  }

  return {
    version: OVERVIEW_VERSION,
    isSample: project.isSample,
    name: project.name,
    fullName: project.fullName,
    url: project.url,
    branch: project.branch,
    scannedAt: project.scannedAt,
    summary: summarise(stack.filter((name) => FRAMEWORKS.has(name)), mainLanguage(graph.files, lines), facts),
    stack,
    facts: [
      { label: 'Files', value: graph.files.length },
      { label: 'Lines of code', value: mapped.reduce((sum, file) => sum + lines.get(file)!, 0) },
      { label: 'Screens', value: screens },
      { label: 'API endpoints', value: facts.endpoints },
      { label: 'Data models', value: facts.models },
      { label: 'Test files', value: testFiles.length },
    ].filter((fact) => fact.value > 0 || fact.label === 'Test files'),
    health,
    readiness,
    map: { files: mapFiles, hiddenFiles: mapped.length - mapFiles.length, hasHistory },
    featureMap,
    quiz: makeQuiz(project.fullName, featureMap, mapFiles, architecture.screens),
    architecture,
    riskyFiles,
    limits: [
      'Everything here comes from reading the code. Nothing was run, so connections made only while the app is running can be missing.',
      ...(unsupported.size > 0
        ? [`${listOf([...unsupported].map(([extension, files]) => `${files} .${extension}`))} ${graph.unsupportedFiles.length === 1 ? 'file is' : 'files are'} counted but not analysed. Connections are read from JavaScript, TypeScript and Python.`]
        : []),
      ...(store.parseErrors.length > 0 ? [`${plural(new Set(store.parseErrors.map((item) => item.file)).size, 'file')} could not be read completely because of syntax errors.`] : []),
    ],
  };
}

const screenCount = (entities: CodeEntity[]) =>
  new Set(entities.filter((entity) => entity.kind === 'ui_route' && !entity.name.includes('*')).map((entity) => entity.name)).size;

/** file -> files that use it, without tests. */
function findUsers(store: GraphStore): Map<string, Set<string>> {
  const users = new Map<string, Set<string>>();
  for (const [to, edges] of store.incoming) {
    const target = store.entities.get(to)?.file;
    if (!target) continue;
    for (const edge of edges) {
      const user = store.entities.get(edge.from)?.file;
      if (!user || user === target || !USE_EDGES.has(edge.kind) || isTestFile(user) || isTestFile(target)) continue;
      if (!users.has(target)) users.set(target, new Set());
      users.get(target)!.add(user);
    }
  }
  return users;
}

function hasOutsideUser(store: GraphStore, file: string): boolean {
  return (store.entitiesByFile.get(file) || []).some((entity) => (store.incoming.get(entity.id) || []).some((edge) => edge.file !== file));
}

/** Groups of files that import each other, each with one concrete circle as proof. */
function findImportLoops(store: GraphStore): { members: string[]; path: Evidence[] & { file: string }[] }[] {
  const imports = new Map<string, Map<string, { line: number; text: string }>>();
  for (const edges of store.outgoing.values()) {
    for (const edge of edges) {
      const from = store.entities.get(edge.from)?.file;
      const to = store.entities.get(edge.to)?.file;
      // Importing only types disappears when the code is compiled.
      if (edge.kind !== 'IMPORTS_MODULE' || edge.partial || !from || !to || from === to || isTestFile(from)) continue;
      if (!imports.has(from)) imports.set(from, new Map());
      imports.get(from)!.set(to, { line: edge.line, text: edge.snippet });
    }
  }
  const pathBetween = (start: string, goal: string): string[] | null => {
    const previous = new Map<string, string>();
    const queue = [start];
    for (const file of queue) {
      for (const next of imports.get(file)?.keys() || []) {
        if (next === goal) {
          const steps = [file];
          while (steps[0] !== start) steps.unshift(previous.get(steps[0])!);
          return steps;
        }
        if (next !== start && !previous.has(next)) {
          previous.set(next, file);
          queue.push(next);
        }
      }
    }
    return null;
  };

  const done = new Set<string>();
  const loops: { members: string[]; path: Evidence[] & { file: string }[] }[] = [];
  for (const file of [...imports.keys()].sort()) {
    if (done.has(file)) continue;
    const circle = pathBetween(file, file);
    if (!circle) continue;
    const reachable = new Set([file]);
    for (const item of reachable) for (const next of imports.get(item)?.keys() || []) reachable.add(next);
    const members = [...reachable].filter((item) => item === file || pathBetween(item, file) !== null);
    members.forEach((item) => done.add(item));
    loops.push({ members, path: circle.map((item, index) => ({ file: item, ...imports.get(item)!.get(circle[(index + 1) % circle.length])! })) });
  }
  return loops.sort((a, b) => a.path.length - b.path.length);
}

function namesIn(store: GraphStore, file: string): string[] {
  const own = (store.entitiesByFile.get(file) || []).filter((entity) => ['function', 'component', 'hook', 'class', 'route', 'model'].includes(entity.kind));
  const top = own.filter((entity) => !entity.containerId || store.entities.get(entity.containerId)?.kind === 'module');
  return top
    .sort((a, b) => Number(b.exported) - Number(a.exported) || b.endLine - b.line - (a.endLine - a.line))
    .slice(0, 5)
    .map((entity) => (entity.kind === 'route' && entity.routePaths?.length ? `${entity.httpMethod} ${entity.routePaths[0]}` : entity.name));
}

function readPackages(texts: Map<string, string>): Set<string> {
  const packages = new Set<string>();
  for (const [file, text] of texts) {
    const name = path.posix.basename(file);
    if (name === 'package.json') {
      try {
        const manifest = JSON.parse(text);
        for (const section of ['dependencies', 'devDependencies']) Object.keys(manifest[section] || {}).forEach((item) => packages.add(item));
      } catch {
        // An unreadable manifest names no packages.
      }
    } else if (/^requirements.*\.txt$/.test(name)) {
      for (const line of text.split('\n')) {
        const match = /^\s*([A-Za-z0-9][\w.-]*)/.exec(line);
        if (match) packages.add(match[1].toLowerCase());
      }
    }
  }
  return packages;
}

const LANGUAGES: Record<string, string> = {
  ts: 'TypeScript', tsx: 'TypeScript', mts: 'TypeScript', cts: 'TypeScript', js: 'JavaScript', jsx: 'JavaScript', mjs: 'JavaScript', cjs: 'JavaScript', py: 'Python',
  go: 'Go', rs: 'Rust', java: 'Java', kt: 'Kotlin', rb: 'Ruby', php: 'PHP', cs: 'C#', c: 'C', h: 'C', cpp: 'C++', cc: 'C++', hpp: 'C++', swift: 'Swift', scala: 'Scala', vue: 'Vue', svelte: 'Svelte',
};

function mainLanguage(files: string[], lines: Map<string, number>): string | undefined {
  const totals = new Map<string, number>();
  for (const file of files) {
    const language = LANGUAGES[path.posix.extname(file).slice(1).toLowerCase()];
    if (language) totals.set(language, (totals.get(language) || 0) + (lines.get(file) || 0));
  }
  return [...totals].sort((a, b) => b[1] - a[1])[0]?.[0];
}

function summarise(frameworks: string[], language: string | undefined, facts: { screens: number; endpoints: number; models: number }): string {
  const kind = frameworks.length > 0 ? `${listOf(frameworks.slice(0, 3))} project` : 'project';
  const parts = [
    facts.screens > 0 && plural(facts.screens, 'screen'),
    facts.endpoints > 0 && plural(facts.endpoints, 'API endpoint'),
    facts.models > 0 && plural(facts.models, 'data model'),
  ].filter((part): part is string => Boolean(part));
  const lead = `${/^[aeiou]/i.test(kind) ? 'An' : 'A'} ${kind}${language ? ` written in ${language}` : ''}`;
  return parts.length > 0 ? `${lead}, with ${listOf(parts)}.` : `${lead}.`;
}

function readHistory(root: string): CommitHistory {
  const log = isGitRoot(root) ? git(root, ['log', '--no-merges', `-n${COMMITS_READ}`, '--name-only', '--pretty=format:%x1e%h%x1f%an%x1f%aI%x1f%P%x1f%s']) : null;
  const commits = (log || '').split('\x1e').filter(Boolean).map((block) => {
    const [header, ...files] = block.split('\n');
    const [hash, author, date, parents, message] = header.split('\x1f');
    // Without a parent the commit lists every file of the project, not the ones it changed.
    return { hash, author, date, message: (message || '').slice(0, 140), files: parents ? files.filter(Boolean) : [] };
  });
  return { commits };
}
