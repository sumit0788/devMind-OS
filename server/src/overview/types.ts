/** The project overview page. The sample project and scanned projects produce exactly this shape. */

/** Raise when the report changes, so stored reports are built again. */
export const OVERVIEW_VERSION = 4;

export type CheckId = 'secrets' | 'risky' | 'access' | 'tests' | 'errors' | 'complexity' | 'size' | 'copies' | 'loops' | 'unused' | 'packages' | 'leftovers' | 'setup';
export type CheckArea = 'safety' | 'reliability' | 'change' | 'order';

export interface HealthCheck {
  id: CheckId;
  area: CheckArea;
  label: string;
  points: number;
  maxPoints: number;
  /** none: the check does not fit this project and does not count. */
  status: 'good' | 'warning' | 'bad' | 'none';
  /** What was measured, e.g. "4 of 31 files are reached by a test". */
  measured: string;
  /** Why it matters. */
  why: string;
  /** The worst places. */
  places: Evidence[];
  morePlaces: number;
}

/** Everything is null when there is no code that can be analysed. */
export interface HealthReport {
  score: number | null;
  /** Can be lower than the score alone would give: a good average must not hide a serious problem. */
  grade: 'A' | 'B' | 'C' | 'D' | null;
  scoreGrade: 'A' | 'B' | 'C' | 'D' | null;
  verdict: { decision: 'stop' | 'careful' | 'go'; title: string; reasons: string[] } | null;
  checks: HealthCheck[];
}

/** A file where a mistake is likely, spreads far or is noticed late. */
export interface RiskyFile {
  path: string;
  usedBy: number;
  reasons: string[];
}

export interface Evidence {
  file: string;
  line?: number;
  text?: string;
  /** What to do about it. */
  fix?: string;
}

export type ReadyState = 'stop' | 'careful' | 'go';

export interface ReadinessCheck {
  id: 'access' | 'danger' | 'errors' | 'tests';
  /** none: there is nothing to check. */
  state: 'good' | 'warning' | 'bad' | 'none';
  /** One or two words for a table. */
  short: string;
  text: string;
  places: Evidence[];
  morePlaces: number;
}

/** Whether one feature can go live, from the code that runs for it. */
export interface Readiness {
  id: string;
  name: string;
  /** Requests, screens or programs it is made of. */
  uses: number;
  /** The code most features run through. Its problems are listed once instead of in every feature. */
  isShared: boolean;
  state: ReadyState;
  checks: ReadinessCheck[];
}

export interface MapFile {
  path: string;
  lines: number;
  /** Files that use this one. Null when the language is not analysed. */
  usedBy: number | null;
  users: string[];
  tested: boolean | null;
  /** Commits that touched the file. Null without enough history. */
  changes: number | null;
  contains: string[];
}

/** What a file does in a feature. */
export type StationKind = 'screen' | 'client' | 'endpoint' | 'check' | 'code' | 'data';

/** A file, or a data model, that features pass through. */
export interface Station {
  /** Index into `FeatureMap.parts`. */
  part: number;
  kind: StationKind;
  name: string;
  file: string;
  line: number;
}

/**
 * checked: something turns away people who are not signed in. inside: the code itself looks at who is signed in.
 * public: works without an account, and usually has to. open: no check found.
 */
export type Access = 'checked' | 'inside' | 'public' | 'open';

/** One thing a feature can do: a request, a screen or a program. */
export interface FeatureUse {
  /** Empty for screens and programs. */
  method: string;
  path: string;
  file: string;
  line: number;
  access: Access | null;
  /** The name of the check. */
  by: string | null;
  writes: boolean;
  data: string[];
  screen: string | null;
  /** Everything that has to work for it, as indexes into `FeatureMap.parts`. */
  needs: number[];
}

export interface Feature {
  id: string;
  name: string;
  /** The way through the code from left to right, as indexes into `FeatureMap.parts`. */
  stations: number[];
  uses: FeatureUse[];
  /** All files and data models behind the feature. */
  files: number;
}

export interface FeatureMap {
  /** What features were found from: requests of the API, screens without one, or programs without either. */
  source: 'requests' | 'screens' | 'programs';
  features: Feature[];
  hiddenFeatures: number;
  stations: Station[];
  /** File paths, and `file#Model` for data models. */
  parts: string[];
}

export interface QuizQuestion {
  question: string;
  options: string[];
  /** Index into `options`. */
  answer: number;
  why: string;
  file: string;
}

export type LayerId = 'screens' | 'components' | 'client' | 'endpoints' | 'checks' | 'logic' | 'data' | 'services' | 'programs';

export interface ArchitectureBox {
  id: string;
  name: string;
  folder: string;
  /** The largest ones. For data the names of the models, for a service what it is used for. */
  files: string[];
  count: number;
  lines: number;
  unit: 'file' | 'data model' | 'service';
}

export interface ArchitectureLayer {
  id: LayerId;
  title: string;
  side: 'browser' | 'server' | 'outside' | 'other';
  boxes: ArchitectureBox[];
}

export interface DataTable {
  name: string;
  file: string;
  line: number;
  fields: { name: string; type: string }[];
  moreFields: number;
  links: { to: string; many: boolean }[];
}

export interface Architecture {
  layers: ArchitectureLayer[];
  /** `from` needs `to`. `count` is the number of file pairs behind it. */
  links: { from: string; to: string; count: number; requests: boolean }[];
  tables: DataTable[];
  /** `guard` is the component that keeps people out who are not signed in. */
  screens: { path: string; component: string; file: string; guard: string | null; requests: string[] }[];
  settings: { name: string; files: string[] }[];
  messages: { name: string; senders: string[]; listeners: string[] }[];
  folders: { path: string; files: number; lines: number }[];
}

export interface CommitHistory {
  commits: { hash: string; message: string; author: string; date: string; files: string[] }[];
}

export interface ProjectOverview {
  version: number;
  isSample: boolean;
  name: string;
  fullName: string;
  url: string | null;
  branch: string;
  scannedAt: string;
  summary: string;
  stack: string[];
  facts: { label: string; value: number }[];
  health: HealthReport;
  readiness: Readiness[];
  map: { files: MapFile[]; hiddenFiles: number; hasHistory: boolean };
  featureMap: FeatureMap;
  quiz: QuizQuestion[];
  architecture: Architecture;
  riskyFiles: RiskyFile[];
  limits: string[];
}
