import { GraphStore } from '../twin/impact/graphStore.js';
import { isTestFile } from '../twin/impact/sourceFiles.js';
import { CodeFacts, Place } from './codeFacts.js';
import { plural } from './format.js';
import { isDangerous } from './health.js';
import { Evidence, Feature, FeatureUse, Readiness, ReadinessCheck, ReadyState } from './types.js';

/** With fewer features, "shared by most of them" says nothing. */
const FEATURES_FOR_SHARED = 3;
const WELL_TESTED = 0.6;
const MAX_PLACES = 4;
const RUNS = new Set(['function', 'component', 'hook', 'method', 'route', 'middleware']);

export interface ReadinessInput {
  store: GraphStore;
  features: Feature[];
  /** Feature id -> ids of everything that runs for it. */
  runs: Map<string, Set<string>>;
  parts: string[];
  /** Ids of everything a test runs. */
  tested: Set<string>;
  risky: CodeFacts['risky'];
  secrets: (Evidence & { what: string })[];
  unhandled: Place[];
  /** Endpoints that change something or belong to an admin area. */
  guarded: FeatureUse[];
}

/** What still has to be done for each feature before people can use it. Worst first. */
export function judgeReadiness(input: ReadinessInput): Readiness[] {
  const { store, features, runs } = input;
  const majority = features.length >= FEATURES_FOR_SHARED ? features.length / 2 : Infinity;

  const filesOf = new Map(features.map((feature) => [feature.id, new Set(feature.uses.flatMap((use) => use.needs).map((part) => input.parts[part].split('#')[0]))]));
  /** The features a line of code runs for. Lines outside of functions run as soon as their file is needed. */
  const featuresAt = (file: string, line: number) => {
    const [around] = (store.entitiesByFile.get(file) || [])
      .filter((entity) => RUNS.has(entity.kind) && entity.line <= line && entity.endLine >= line)
      .sort((a, b) => a.endLine - a.line - (b.endLine - b.line));
    return features.filter((feature) => (around ? runs.get(feature.id)!.has(around.id) : filesOf.get(feature.id)!.has(file)));
  };

  interface Group {
    risky: ReadinessInput['risky'];
    secrets: ReadinessInput['secrets'];
    unhandled: Place[];
    functions: string[];
  }
  const empty = (): Group => ({ risky: [], secrets: [], unhandled: [], functions: [] });
  const own = new Map(features.map((feature) => [feature.id, empty()]));
  const shared = empty();
  /** What most features need is one job, not one job per feature. */
  const assign = (users: Feature[], put: (group: Group) => void) => {
    if (users.length > majority) put(shared);
    else for (const user of users) put(own.get(user.id)!);
  };
  for (const item of input.risky) assign(featuresAt(item.file, item.line), (group) => group.risky.push(item));
  for (const item of input.secrets) assign(featuresAt(item.file, item.line ?? 1), (group) => group.secrets.push(item));
  for (const item of input.unhandled) assign(featuresAt(item.file, item.line), (group) => group.unhandled.push(item));
  /** `router.get('/books', listBooks)` only points to code. With its handler written inline it is the code. */
  const isCode = (id: string) => {
    const { kind, file } = store.entities.get(id)!;
    if (kind === 'route') return !(store.outgoing.get(id) || []).some((edge) => edge.kind === 'ROUTE_HANDLER') && !isTestFile(file);
    return kind !== 'middleware' && RUNS.has(kind) && !isTestFile(file);
  };
  const functions = new Set(features.flatMap((feature) => [...runs.get(feature.id)!]));
  for (const id of functions) {
    if (isCode(id)) assign(features.filter((feature) => runs.get(feature.id)!.has(id)), (group) => group.functions.push(id));
  }

  const judge = (group: Group, uses: FeatureUse[]): Pick<Readiness, 'state' | 'checks'> => {
    const guarded = uses.filter((use) => input.guarded.includes(use));
    const open = guarded.filter((use) => use.access === 'open').sort((a, b) => Number(isDangerous(b)) - Number(isDangerous(a)));
    // The password of a demo account is there on purpose.
    const exposed = group.secrets.filter((item) => !/demo|example|fixture|mock/i.test(item.file));
    const danger = [...group.secrets.map(({ file, line, text }) => ({ file, line, text })), ...[...group.risky].sort((a, b) => Number(b.severe) - Number(a.severe)).map(({ file, line, what, fix }) => ({ file, line, text: what, fix }))];
    const tested = group.functions.filter((id) => input.tested.has(id)).length;
    /** The files with the most functions no test runs. */
    const untested = new Map<string, number>();
    for (const id of group.functions) if (!input.tested.has(id)) untested.set(store.entities.get(id)!.file, (untested.get(store.entities.get(id)!.file) || 0) + 1);

    const check = (id: ReadinessCheck['id'], state: ReadinessCheck['state'], short: string, text: string, places: Evidence[] = []): ReadinessCheck => ({ id, state, short, text, places: places.slice(0, MAX_PLACES), morePlaces: Math.max(0, places.length - MAX_PLACES) });
    const checks: ReadinessCheck[] = [
      guarded.length === 0
        ? check('access', 'none', 'Not needed', 'Nothing here changes data')
        : open.length === 0
          ? check('access', 'good', 'Checked', guarded.length === 1 ? 'The request that changes data has a sign-in check' : `All ${guarded.length} requests that change data have a sign-in check`)
          : check('access', open.some(isDangerous) ? 'bad' : 'warning', `${open.length} open`, guarded.length === 1 ? 'No sign-in check found for the request that changes data' : `No sign-in check found for ${open.length === guarded.length ? `any of the ${open.length}` : `${open.length} of ${guarded.length}`} requests that change data`, open.map((use) => ({ file: use.file, line: use.line, text: `${use.method} ${use.path}` }))),
      danger.length === 0
        ? check('danger', 'good', 'Clean', 'No dangerous code or passwords found')
        : check('danger', exposed.length > 0 || group.risky.some((item) => item.severe) ? 'bad' : 'warning', plural(danger.length, 'place'), [
            ...(group.secrets.length > 0 ? [plural(group.secrets.length, 'password or key in the code', 'passwords or keys in the code')] : []),
            ...(group.risky.length > 0 ? [`${plural(group.risky.length, 'place')} that somebody could misuse`] : []),
          ].join(', '), danger),
      group.unhandled.length === 0
        ? check('errors', 'good', 'Handled', 'No ignored errors found')
        : check('errors', 'warning', `${group.unhandled.length} ignored`, `${plural(group.unhandled.length, 'place')} where a failure is not handled`, group.unhandled.map(({ file, line, text }) => ({ file, line, text }))),
      group.functions.length === 0
        ? check('tests', 'none', 'No code', 'No code of its own')
        : check(
            'tests',
            tested === 0 ? 'bad' : tested < group.functions.length * WELL_TESTED ? 'warning' : 'good',
            tested === 0 ? 'None' : `${Math.max(1, Math.floor((100 * tested) / group.functions.length))}%`,
            tested === 0 ? 'No test runs its code' : `Tests run ${tested} of ${plural(group.functions.length, 'function')}`,
            [...untested].sort((a, b) => b[1] - a[1]).map(([file, count]) => ({ file, text: `${plural(count, 'function')} without a test` }))
          ),
    ];
    const isUnsafe = checks.some((item) => item.state === 'bad' && item.id !== 'tests');
    const state: ReadyState = isUnsafe ? 'stop' : checks.some((item) => item.state === 'bad' || item.state === 'warning') ? 'careful' : 'go';
    return { state, checks };
  };

  const rows: Readiness[] = features.map((feature) => ({ id: feature.id, name: feature.name, uses: feature.uses.length, isShared: false, ...judge(own.get(feature.id)!, feature.uses) }));
  if (shared.functions.length > 0) rows.push({ id: '(shared)', name: 'Code most features share', uses: 0, isShared: true, ...judge(shared, []) });
  const ORDER: ReadyState[] = ['stop', 'careful', 'go'];
  const problems = (row: Readiness) => row.checks.reduce((sum, item) => sum + (item.state === 'bad' ? 2 : item.state === 'warning' ? 1 : 0), 0);
  return rows.sort((a, b) => ORDER.indexOf(a.state) - ORDER.indexOf(b.state) || problems(b) - problems(a) || b.uses - a.uses);
}
