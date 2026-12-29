import { fileLabel } from './features.js';
import { Architecture, FeatureMap, MapFile, QuizQuestion } from './types.js';

const ASKED = 5;

/** The same project always gets the same order. */
const hash = (text: string) => [...text].reduce((value, letter) => (Math.imul(value, 31) + letter.charCodeAt(0)) >>> 0, 7);
const mixed = (items: string[], seed: string) => [...items].sort((a, b) => hash(seed + a) - hash(seed + b));

/** Questions whose answers follow from the analysis. One is only asked when exactly one option is right. */
export function makeQuiz(seed: string, map: FeatureMap, files: MapFile[], screens: Architecture['screens']): QuizQuestion[] {
  const questions: QuizQuestion[] = [];
  const ask = (question: string, right: string, wrong: string[], why: string, file: string) => {
    const options = mixed([...new Set(wrong)].filter((item) => item !== right), seed + question).slice(0, 3);
    if (options.length < 2) return;
    const all = mixed([right, ...options], `${question}${seed}`);
    questions.push({ question, options: all, answer: all.indexOf(right), why, file });
  };
  const top = <T>(items: T[], value: (item: T) => number): [T, T[]] | null => {
    const sorted = [...items].sort((a, b) => value(b) - value(a));
    const lower = sorted.filter((item) => value(item) < value(sorted[0]));
    return lower.length >= 2 && lower.length === sorted.length - 1 ? [sorted[0], lower.slice(0, 5)] : null;
  };
  const uses = map.features.flatMap((feature) => feature.uses);
  const label = (use: (typeof uses)[number]) => `${use.method} ${use.path}`;

  const broken = (part: number) => map.features.filter((feature) => feature.uses.some((use) => use.needs.includes(part))).length;
  // Everything runs through the file that starts the server. That is no question.
  const fileStations = map.stations.filter((station) => !map.parts[station.part].includes('#') && !(station.kind === 'endpoint' && broken(station.part) === map.features.length));
  const worst = [...fileStations].sort((a, b) => broken(b.part) - broken(a.part));
  if (worst.length > 2 && broken(worst[0].part) > 1) {
    const count = broken(worst[0].part);
    ask(
      'Which of these files breaks the most features if it stops working?',
      worst[0].file,
      worst.filter((station) => broken(station.part) < count).map((station) => station.file),
      `${count} of ${map.features.length} features run through ${fileLabel(worst[0].file)}.`,
      worst[0].file
    );
  }

  const open = uses.filter((use) => use.access === 'open').sort((a, b) => Number(b.writes) - Number(a.writes))[0];
  if (open) {
    ask('Which of these can be called without signing in?', label(open), uses.filter((use) => use.access === 'checked').map(label), `No sign-in check was found in front of ${label(open)}.`, open.file);
  }

  const checked = uses.filter((use) => use.access === 'checked').sort((a, b) => Number(b.writes) - Number(a.writes))[0];
  if (checked) {
    const names = map.stations.filter((station) => station.kind === 'code' || station.kind === 'endpoint').map((station) => station.name);
    ask(`What decides whether somebody may use ${label(checked)}?`, checked.by!, ['Nothing, anybody can use it', ...names.slice(0, 6)], `${checked.by} runs before the code of this request.`, checked.file);
  }

  const shown = uses.find((use) => use.screen && use.writes) ?? uses.find((use) => use.screen);
  if (shown) {
    const same = new Set(uses.filter((use) => label(use) === label(shown)).map((use) => use.screen));
    ask(`Which screen or component sends ${label(shown)}?`, shown.screen!, uses.flatMap((use) => (use.screen && !same.has(use.screen) ? [use.screen] : [])), `${shown.screen} leads to the code that sends it.`, shown.file);
  }

  const models = map.stations.filter((station) => station.kind === 'data').map((station) => station.name);
  const stored = uses.find((use) => use.writes && use.data.length === 1) ?? uses.find((use) => use.data.length === 1);
  if (stored) ask(`Which data does ${label(stored)} work with?`, stored.data[0], models.filter((name) => !stored.data.includes(name)), `Its code reads or saves ${stored.data[0]}.`, stored.file);

  const changed = top(files.filter((file) => file.changes !== null), (file) => file.changes!);
  if (changed) ask('Which file changed most often lately?', changed[0].path, changed[1].map((file) => file.path), `${changed[0].changes} recent commits touched it.`, changed[0].path);

  const used = top(files.filter((file) => file.usedBy !== null), (file) => file.usedBy!);
  if (used) ask('Which file do the most other files depend on?', used[0].path, used[1].map((file) => file.path), `${used[0].usedBy} other files use it.`, used[0].path);

  const tested = files.filter((file) => file.tested === true);
  const untested = files.filter((file) => file.tested === false).sort((a, b) => b.lines - a.lines);
  if (tested.length > 0) ask('Which of these files is run by a test?', tested[0].path, untested.map((file) => file.path).slice(0, 6), 'The others hold logic, but no test reaches them.', tested[0].path);

  const page = screens.find((screen) => /[a-z]/i.test(screen.path) && screens.filter((other) => other.component === screen.component).length === 1);
  if (page) ask(`What do people see at ${page.path}?`, page.component, screens.map((screen) => screen.component), `The address ${page.path} shows ${page.component}.`, page.file);

  // Only when every user is listed, so that the wrong answers are wrong.
  const shared = files.filter((file) => file.usedBy && file.usedBy === file.users.length).sort((a, b) => b.usedBy! - a.usedBy!)[0];
  if (shared) {
    const others = files.filter((file) => file.usedBy !== null && file.path !== shared.path && !shared.users.includes(file.path));
    ask(`Which of these files uses ${fileLabel(shared.path)}?`, shared.users[0], others.slice(0, 8).map((file) => file.path), `${fileLabel(shared.path)} is used by ${shared.users.length === 1 ? 'one file' : `${shared.users.length} files`}.`, shared.path);
  }

  const longest = top(files, (file) => file.lines);
  if (longest) ask('Which is the longest file?', longest[0].path, longest[1].map((file) => file.path), `It has ${longest[0].lines.toLocaleString('en-US')} lines.`, longest[0].path);

  return questions.slice(0, ASKED);
}
