import { CodePart, CodeFacts, Copy, PackageProblem, Place } from './codeFacts.js';
import { fileLabel } from './features.js';
import { listOf, plural } from './format.js';
import { CheckArea, CheckId, Evidence, FeatureUse, HealthCheck, HealthReport } from './types.js';

export const LARGE_FILE_LINES = 400;
const LONG_FUNCTION = 80;
const LONG_COMPONENT = 250;
const MANY_BRANCHES = 15;
const MANY_COMPONENT_BRANCHES = 25;

export const isHard = (part: CodePart) =>
  part.lines > (part.isComponent ? LONG_COMPONENT : LONG_FUNCTION) || part.branches > (part.isComponent ? MANY_COMPONENT_BRANCHES : MANY_BRANCHES);

/** Everything the score is made of. */
export interface HealthInput {
  lines: Map<string, number>;
  sources: string[];
  logicFiles: string[];
  testFiles: string[];
  /** Files whose functions a test runs. */
  tested: Set<string>;
  secrets: (Evidence & { what: string })[];
  envFiles: string[];
  /** Endpoints that change something or belong to an admin area. */
  guarded: FeatureUse[];
  facts: CodeFacts;
  unhandled: { places: number; unhandled: (Place & { side: 'server' | 'browser' })[] };
  largeFiles: string[];
  copies: { copies: Copy[]; copiedLines: number };
  loops: { members: string[]; path: (Evidence & { file: string })[] }[];
  unused: string[];
  packages: { declared: number; problems: PackageProblem[] } | null;
  setup: { name: string; isThere: boolean }[];
  /** Files no test runs, the ones other code depends on most first. */
  untested: { file: string; users: number }[];
}

/** Without a sign-in check, anybody can delete things or act as an administrator. */
export const isDangerous = (use: FeatureUse) => use.writes && (use.method === 'DELETE' || /(^|\/)admin(\/|$)|\/(?:delete|remove)$/i.test(use.path));

const share = (part: number, whole: number) => (whole > 0 ? Math.min(1, part / whole) : 0);
const worse = (value: number) => Math.max(0, 1 - value);
const GRADES = ['A', 'B', 'C', 'D'] as const;
type Grade = (typeof GRADES)[number];

export function judgeHealth(input: HealthInput): HealthReport {
  const { facts, lines, secrets, envFiles, loops, largeFiles, unused, packages, setup, copies } = input;
  if (input.logicFiles.length === 0) return { score: null, grade: null, scoreGrade: null, verdict: null, checks: [] };

  const sum = (files: string[]) => files.reduce((total, file) => total + lines.get(file)!, 0);
  const sourceLines = sum(input.sources);
  const open = input.guarded.filter((use) => use.access === 'open');
  const secretFiles = [...new Set(secrets.map((item) => item.file))];
  const hard = facts.parts.filter(isHard).sort((a, b) => b.branches + b.lines / 8 - (a.branches + a.lines / 8));
  const errorPlaces = input.unhandled.places + facts.catches;
  const missing = setup.filter((item) => !item.isThere).map((item) => item.name);
  const severe = facts.risky.filter((item) => item.severe);
  const weightOf = (items: CodeFacts['risky']) => items.reduce((total, item) => total + (item.severe ? 0.5 : 0.2), 0);

  const now = {
    credentials: secretFiles.length + envFiles.length,
    risky: weightOf(facts.risky),
    openEndpoints: open.length,
    testedFiles: input.logicFiles.filter((file) => input.tested.has(file)).length,
    unhandled: input.unhandled.unhandled.length + facts.silentCatches.length,
    hardParts: hard.length,
    largeLines: sum(largeFiles),
    copiedLines: copies.copiedLines,
    loopFiles: loops.reduce((total, loop) => total + loop.members.length, 0),
    unusedFiles: unused.length,
    packageProblems: packages?.problems.length ?? 0,
    leftovers: facts.leftovers.length,
    setupMissing: missing.length,
  };

  // ---- The checks. `quality` goes from 0 to 1, `weight` says how much of the score it is ----
  interface Check {
    id: CheckId;
    area: CheckArea;
    label: string;
    weight: number;
    applies: boolean;
    quality: number;
    /** Why it matters, in a sentence or two. */
    why: string;
    measured: string;
    places: Evidence[];
  }
  const at = ({ file, line, text }: Evidence): Evidence => ({ file, line, text });
  const CHECKS: Check[] = [
    {
      id: 'secrets', area: 'safety', label: 'Passwords and keys', weight: 12, applies: true,
      quality: worse(0.5 * now.credentials),
      why: 'Anyone who can read this code can use them. Read them from environment variables and replace the old values.',
      measured: now.credentials === 0 ? 'None are written into the code' : `${plural(now.credentials, 'file')} with a password or key inside`,
      places: [...secrets.map(at), ...envFiles.map((file) => ({ file }))],
    },
    {
      id: 'risky', area: 'safety', label: 'Dangerous code', weight: 10, applies: true,
      quality: worse(now.risky),
      why: 'Somebody from outside could use these places to read data or to take over the app.',
      measured: facts.risky.length === 0 ? 'None of the known dangerous patterns were found' : `${plural(facts.risky.length, 'place')} that somebody could misuse`,
      places: [...facts.risky].sort((a, b) => Number(b.severe) - Number(a.severe)).map(({ file, line, what, fix }) => ({ file, line, text: what, fix })),
    },
    {
      id: 'access', area: 'safety', label: 'Protected endpoints', weight: 8, applies: input.guarded.length > 0,
      quality: worse(share(now.openEndpoints, input.guarded.length)),
      why: 'No sign-in check was found in front of these. Some may be open on purpose. The others let anybody change data.',
      measured: open.length === 0 ? 'Every endpoint that changes data has a sign-in check' : `${open.length} of ${plural(input.guarded.length, 'endpoint')} that ${input.guarded.length === 1 ? 'changes' : 'change'} data ${open.length === 1 ? 'has' : 'have'} no sign-in check`,
      places: open.map((use) => ({ file: use.file, line: use.line, text: `${use.method} ${use.path}` })),
    },
    {
      id: 'tests', area: 'reliability', label: 'Tests', weight: 18, applies: true,
      quality: share(now.testedFiles, input.logicFiles.length),
      why: 'When code without a test breaks, the people using the app are the first to notice.',
      measured: input.testFiles.length === 0 ? 'No tests found' : `Tests run ${now.testedFiles} of ${plural(input.logicFiles.length, 'file')} with logic`,
      places: input.untested.map(({ file, users }) => ({ file, text: `used by ${plural(users, 'file')}` })),
    },
    {
      id: 'errors', area: 'reliability', label: 'Handling of errors', weight: 12, applies: errorPlaces > 0,
      quality: worse(share(now.unhandled, errorPlaces)),
      why: 'When something fails here, nobody is told: the request hangs, or the screen just stays as it is.',
      measured: now.unhandled === 0 ? 'Every place that can fail deals with it' : `${now.unhandled} of ${plural(errorPlaces, 'place')} that can fail ${now.unhandled === 1 ? 'ignores' : 'ignore'} the error`,
      places: [...input.unhandled.unhandled, ...facts.silentCatches].map(at),
    },
    {
      id: 'complexity', area: 'change', label: 'Hard functions', weight: 9, applies: facts.parts.length > 0,
      quality: worse(5 * share(now.hardParts, facts.parts.length)),
      why: 'Code like this is hard to follow, so changing it goes wrong more often.',
      measured: hard.length === 0 ? 'No function is very long or has too many ways through it' : `${hard.length} of ${plural(facts.parts.length, 'function')} ${hard.length === 1 ? 'is' : 'are'} too long or too branched`,
      places: hard.map((part) => ({ file: part.file, line: part.line, text: `${part.name}, ${plural(part.lines, 'line')}, ${plural(part.branches, 'way')} through` })),
    },
    {
      id: 'size', area: 'change', label: 'File size', weight: 7, applies: true,
      quality: worse(share(now.largeLines, sourceLines)),
      why: 'In a long file it is hard to find things, and changes get in the way of each other.',
      measured: largeFiles.length === 0 ? `No file is longer than ${LARGE_FILE_LINES} lines` : `${plural(largeFiles.length, 'file')} longer than ${LARGE_FILE_LINES} lines, ${Math.round(100 * share(now.largeLines, sourceLines))}% of the code`,
      places: largeFiles.map((file) => ({ file, text: plural(lines.get(file)!, 'line') })),
    },
    {
      id: 'copies', area: 'change', label: 'Copied code', weight: 7, applies: true,
      quality: worse(5 * share(now.copiedLines, sourceLines)),
      why: 'A mistake in copied code has to be fixed in every copy.',
      measured: copies.copies.length === 0 ? 'No block of code appears twice' : `${plural(copies.copies.length, 'block')} ${copies.copies.length === 1 ? 'appears' : 'appear'} more than once, ${plural(copies.copiedLines, 'line')}`,
      places: copies.copies.map((copy) => ({ file: copy.b.file, line: copy.b.line, text: `${plural(copy.lines, 'line')} as in ${copy.a.file}:${copy.a.line}` })),
    },
    {
      id: 'loops', area: 'change', label: 'Import loops', weight: 7, applies: true,
      quality: worse(3 * share(now.loopFiles, input.sources.length)),
      why: 'These files need each other, so none of them can be changed, tested or reused alone.',
      measured: loops.length === 0 ? 'No files import each other in a circle' : `${plural(now.loopFiles, 'file')} import each other in a circle`,
      places: loops.map(({ path }) => ({ file: path[0].file, line: path[0].line, text: `${[...path, path[0]].map((step) => fileLabel(step.file)).join(' > ')}` })),
    },
    {
      id: 'unused', area: 'order', label: 'Unused files', weight: 3, applies: true,
      quality: worse(3 * share(now.unusedFiles, input.logicFiles.length)),
      why: 'They still have to be read and kept working. Delete what is no longer needed.',
      measured: unused.length === 0 ? 'Every file is used somewhere' : `${plural(unused.length, 'file')} that nothing imports`,
      places: [...unused].sort((a, b) => lines.get(b)! - lines.get(a)!).map((file) => ({ file, text: plural(lines.get(file)!, 'line') })),
    },
    {
      id: 'packages', area: 'order', label: 'Packages', weight: 3, applies: packages !== null && packages.declared + packages.problems.length > 0,
      quality: worse(3 * share(now.packageProblems, packages?.declared || 1)),
      why: 'Unused packages can bring security holes. Packages that are not listed break the next installation.',
      measured: now.packageProblems === 0 ? 'Every installed package is used' : `${plural(now.packageProblems, 'package')} installed for nothing or not listed`,
      places: (packages?.problems ?? []).map((item) => ({ file: item.file, line: item.line, text: `${item.name} is ${item.isMissing ? 'used but not listed' : 'installed but not used'}` })),
    },
    {
      id: 'leftovers', area: 'order', label: 'Leftovers', weight: 2, applies: true,
      quality: worse((100 * now.leftovers) / Math.max(sourceLines, 500)),
      why: 'Debug output, open notes and switched-off code hide what matters.',
      measured: now.leftovers === 0 ? 'No debug output, open notes or switched-off code' : `${plural(now.leftovers, 'line')} of debug output, open notes or switched-off code`,
      places: facts.leftovers.map(at),
    },
    {
      id: 'setup', area: 'order', label: 'Project setup', weight: 2, applies: true,
      quality: worse(share(now.setupMissing, setup.length)),
      why: 'These keep mistakes out and help the next person to start.',
      measured: missing.length === 0 ? 'Everything a project needs around its code is there' : `Missing: ${listOf(missing)}`,
      places: [],
    },
  ];

  // Checks that do not fit the project are left out, and the others share the 100 points.
  const applying = CHECKS.filter((check) => check.applies);
  const weights = applying.reduce((total, check) => total + check.weight, 0);
  const score = Math.round((100 * applying.reduce((total, check) => total + check.weight * check.quality, 0)) / weights);
  const checks: HealthCheck[] = CHECKS.map((check) => {
    const { quality } = check;
    return {
      id: check.id,
      area: check.area,
      label: check.label,
      points: check.applies ? Math.round(check.weight * quality * 10) / 10 : 0,
      maxPoints: check.weight,
      status: !check.applies ? 'none' : quality >= 0.9 ? 'good' : quality >= 0.5 ? 'warning' : 'bad',
      measured: check.applies ? check.measured : 'Does not apply to this project',
      why: check.why,
      places: check.applies ? check.places.slice(0, 3) : [],
      morePlaces: check.applies ? Math.max(0, check.places.length - 3) : 0,
    };
  });

  // ---- The grade: a good average must not hide a serious problem ----
  const blockers: string[] = [];
  let limit: Grade = 'A';
  const allowAtMost = (grade: Grade, reason: string, isBlocker = true) => {
    if (GRADES.indexOf(grade) > GRADES.indexOf(limit)) limit = grade;
    if (isBlocker) blockers.push(reason);
  };
  // The password of a demo account costs points, but it is there on purpose.
  const exposed = [...secretFiles, ...envFiles].filter((file) => !/demo|example|fixture|mock/i.test(file));
  if (exposed.length > 0) allowAtMost('C', `A password or key can be read in ${listOf(exposed.slice(0, 2).map(fileLabel))}${exposed.length > 2 ? ' and more files' : ''}.`);
  for (const what of new Set(severe.map((item) => item.what))) {
    const places = severe.filter((item) => item.what === what);
    allowAtMost('C', `${what} in ${fileLabel(places[0].file)}${places.length > 1 ? ` and ${plural(places.length - 1, 'more place')}` : ''}.`);
  }
  const dangerous = open.filter(isDangerous);
  if (dangerous.length > 0) allowAtMost('C', `No sign-in check was found for ${dangerous[0].method} ${dangerous[0].path}${dangerous.length > 1 ? ` and ${plural(dangerous.length - 1, 'more dangerous endpoint')}` : ''}.`);
  else if (open.length >= 3 && open.length > input.guarded.length / 2) allowAtMost('C', `Most endpoints that change data have no sign-in check (${open.length} of ${input.guarded.length}).`);
  if (now.testedFiles === 0) allowAtMost('C', 'No test runs any of the code.', false);

  const scoreGrade: Grade = score >= 85 ? 'A' : score >= 70 ? 'B' : score >= 50 ? 'C' : 'D';
  const grade = GRADES[Math.max(GRADES.indexOf(scoreGrade), GRADES.indexOf(limit))];
  const weakest = checks
    .filter((check) => check.maxPoints >= 6 && (check.status === 'bad' || (check.area === 'safety' && check.status === 'warning')))
    .sort((a, b) => b.maxPoints - b.points - (a.maxPoints - a.points))
    .map((check) => `${check.label}: ${check.measured.charAt(0).toLowerCase()}${check.measured.slice(1)}.`);
  const verdict: HealthReport['verdict'] =
    blockers.length > 0
      ? { decision: 'stop', title: 'Fix this before it goes live', reasons: blockers.slice(0, 4) }
      : weakest.length > 0 || grade === 'C' || grade === 'D'
        ? { decision: 'careful', title: 'No blockers, but not in good shape yet', reasons: weakest.slice(0, 3) }
        : { decision: 'go', title: 'Nothing in the code speaks against a release', reasons: [] };

  return { score, grade, scoreGrade, verdict, checks };
}
