import { isTestFile } from '../twin/impact/sourceFiles.js';
import { plural } from './format.js';
import { isDangerous } from './health.js';

/** With fewer features, "shared by most of them" says nothing. */
const FEATURES_FOR_SHARED = 3;
const WELL_TESTED = 0.6;
const MAX_PLACES = 4;
const RUNS = new Set(['function', 'component', 'hook', 'method', 'route', 'middleware']);

/** What still has to be done for each feature before people can use it. Worst first. */
export function judgeReadiness(input) {
  const { store, features, runs } = input;
  const majority = features.length >= FEATURES_FOR_SHARED ? features.length / 2 : Infinity;

  const filesOf = new Map(features.map((feature) => [feature.id, new Set(feature.uses.flatMap((use) => use.needs).map((part) => input.parts[part].split('#')[0]))]));
  /** The features a line of code runs for. Lines outside of functions run as soon as their file is needed. */
  const featuresAt = (file, line) => {
    const [around] = (store.entitiesByFile.get(file) || [])
      .filter((entity) => RUNS.has(entity.kind) && entity.line <= line && entity.endLine >= line)
      .sort((a, b) => a.endLine - a.line - (b.endLine - b.line));
    return features.filter((feature) => (around ? runs.get(feature.id).has(around.id) : filesOf.get(feature.id).has(file)));
  };

  const empty = () => ({ risky: [], secrets: [], unhandled: [], functions: [] });
  const own = new Map(features.map((feature) => [feature.id, empty()]));
  const shared = empty();
  /** What most features need is one job, not one job per feature. */
  const assign = (users, put) => {
    if (users.length > majority) put(shared);
    else for (const user of users) put(own.get(user.id));
  };
  for (const item of input.risky) assign(featuresAt(item.file, item.line), (group) => group.risky.push(item));
  for (const item of input.secrets) assign(featuresAt(item.file, item.line ?? 1), (group) => group.secrets.push(item));
  for (const item of input.unhandled) assign(featuresAt(item.file, item.line), (group) => group.unhandled.push(item));
  /** `router.get('/books', listBooks)` only points to code. With its handler written inline it is the code. */
  const isCode = (id) => {
    const { kind, file } = store.entities.get(id);
    if (kind === 'route') return !(store.outgoing.get(id) || []).some((edge) => edge.kind === 'ROUTE_HANDLER') && !isTestFile(file);
    return kind !== 'middleware' && RUNS.has(kind) && !isTestFile(file);
  };
  const functions = new Set(features.flatMap((feature) => [...runs.get(feature.id)]));
  for (const id of functions) {
    if (isCode(id)) assign(features.filter((feature) => runs.get(feature.id).has(id)), (group) => group.functions.push(id));
  }

  const judge = (group, uses) => {
    const guarded = uses.filter((use) => input.guarded.includes(use));
    const open = guarded.filter((use) => use.access === 'open').sort((a, b) => Number(isDangerous(b)) - Number(isDangerous(a)));
    // The password of a demo account is there on purpose.
    const exposed = group.secrets.filter((item) => !/demo|example|fixture|mock/i.test(item.file));
    const danger = [...group.secrets.map(({ file, line, text }) => ({ file, line, text })), ...[...group.risky].sort((a, b) => Number(b.severe) - Number(a.severe)).map(({ file, line, what, fix }) => ({ file, line, text: what, fix }))];
    const tested = group.functions.filter((id) => input.tested.has(id)).length;
    /** The files with the most functions no test runs. */
    const untested = new Map();
    for (const id of group.functions) if (!input.tested.has(id)) untested.set(store.entities.get(id).file, (untested.get(store.entities.get(id).file) || 0) + 1);

    const check = (id, state, short, text, places = []) => ({ id, state, short, text, places: places.slice(0, MAX_PLACES), morePlaces: Math.max(0, places.length - MAX_PLACES) });
    const checks = [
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
    const state = isUnsafe ? 'stop' : checks.some((item) => item.state === 'bad' || item.state === 'warning') ? 'careful' : 'go';
    return { state, checks };
  };

  const rows = features.map((feature) => ({ id: feature.id, name: feature.name, uses: feature.uses.length, isShared: false, ...judge(own.get(feature.id), feature.uses) }));
  if (shared.functions.length > 0) rows.push({ id: '(shared)', name: 'Code most features share', uses: 0, isShared: true, ...judge(shared, []) });
  const ORDER = ['stop', 'careful', 'go'];
  const problems = (row) => row.checks.reduce((sum, item) => sum + (item.state === 'bad' ? 2 : item.state === 'warning' ? 1 : 0), 0);
  return rows.sort((a, b) => ORDER.indexOf(a.state) - ORDER.indexOf(b.state) || problems(b) - problems(a) || b.uses - a.uses);
}
