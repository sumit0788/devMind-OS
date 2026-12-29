/**
 * Shared types for the entity-level change impact engine.
 *
 * An "entity" is the smallest named unit of code a line can belong to: a function, a method, a
 * config key, an interface field, a route registration, a test case, a top-level statement...
 * An "edge" always points from the DEPENDENT to its DEPENDENCY and carries the source line that proves it.
 */

export type EntityKind =
  | 'function'
  | 'component'
  | 'hook'
  | 'class'
  | 'method'
  | 'variable'
  | 'property'
  | 'interface'
  | 'type'
  | 'enum'
  | 'field'
  | 'model'
  | 'route'
  | 'ui_route'
  | 'middleware'
  | 'statement'
  | 'import'
  | 'test'
  /** A CSS rule. */
  | 'style'
  /** An entry of a package.json dependency section. */
  | 'package'
  /** A whole file. */
  | 'module';

export type EdgeKind =
  | 'CALLS'
  | 'INSTANTIATES'
  | 'RENDERS'
  | 'READS'
  | 'WRITES'
  | 'REFERENCES'
  | 'CAPTURES'
  | 'TYPE_REF'
  | 'EXTENDS'
  | 'IMPLEMENTED_BY'
  | 'MUTATED_BY'
  | 'ROUTE_HANDLER'
  | 'ROUTE_MIDDLEWARE'
  | 'MOUNTED_BY'
  | 'HTTP_CALL'
  | 'QUERIES'
  | 'CONTEXT_VALUE'
  | 'TEST_SETUP'
  | 'IMPORT_BINDING'
  | 'IMPORTS_MODULE'
  /** From the code that listens for an event to the code that sends it. */
  | 'EVENT'
  /** From code to the file it is written in; only used when that file can no longer be loaded. */
  | 'DEFINED_IN';

export type Confidence = 'high' | 'medium' | 'low';

export interface SignatureInfo {
  params: { name: string; type: string; optional: boolean; destructuredKeys?: string[] }[];
  returnType: string;
  isAsync: boolean;
}

export interface CodeEntity {
  id: string;
  kind: EntityKind;
  /** Short display name, e.g. `login`. */
  name: string;
  /** Name including its containers, e.g. `AuthService.login`. */
  qualifiedName: string;
  file: string;
  line: number;
  endLine: number;
  exported: boolean;
  isTest: boolean;
  containerId?: string;
  snippet: string;
  /** True when the entity only exists at compile time (interfaces, type aliases and their fields). */
  typeOnly: boolean;
  /** Routes only: every absolute path the route is reachable on once router mounts are applied. */
  routePaths?: string[];
  httpMethod?: string;
  /** `{ login }` in an exported object: only forwards another entity, so it is never reported itself. */
  forwards?: boolean;
}

/** Comparison data, only computed for entities of files that changed. */
export interface EntityDetail {
  /** Token stream without comments, whitespace or nested entities. */
  tokens: string[];
  signature?: SignatureInfo;
  /** Declared or inferred type of a variable, property or field. */
  valueType?: string;
  /** Keys of object literals sent with res.json()/res.send(), dotted when nested. */
  responseKeys: string[];
}

export interface CodeEdge {
  /** Dependent entity id. */
  from: string;
  /** Dependency entity id. */
  to: string;
  kind: EdgeKind;
  file: string;
  line: number;
  snippet: string;
  description: string;
  confidence: Confidence;
  /** Only a member of `to` is used (`config.port`), or, for IMPORTS_MODULE, only its types. */
  partial?: boolean;
  /** IMPORTS_MODULE only: loaded when a function runs (`import('./page')`), not when the file itself is loaded. */
  lazy?: boolean;
  /** IMPORTS_MODULE only: the path as written in the source. */
  specifier?: string;
  /** Call whose result is discarded: effects only travel through side effects or exceptions. */
  resultDiscarded?: boolean;
  /** CAPTURES only: declaration range of the captured local inside `to`. */
  capturedRange?: [number, number];
}

export type LimitationCode =
  | 'PARSE_ERROR'
  | 'UNSUPPORTED_LANGUAGE'
  | 'HEURISTIC_LANGUAGE'
  | 'UNRESOLVED_IMPORT'
  | 'UNRESOLVED_CALL'
  | 'DYNAMIC_ACCESS'
  | 'DYNAMIC_IMPORT'
  | 'STRING_REFERENCE'
  | 'UNMOUNTED_ROUTER'
  | 'UNMATCHED_ROUTE_CONSUMER'
  | 'MOCKED_DEPENDENCY'
  | 'TYPE_ERASURE'
  | 'COMPILER_CHECK_SKIPPED'
  | 'UNSPECIFIED_CHANGE'
  | 'USED_BY_TOOLS'
  | 'STATIC_ANALYSIS';

export interface Limitation {
  code: LimitationCode;
  message: string;
  /** True when these places could add impact that is not listed and only a person can decide it. Otherwise it is a note. */
  open: boolean;
  locations?: { file: string; line: number; snippet?: string }[];
}

export interface NamedSite {
  name: string;
  file: string;
  line: number;
  snippet: string;
  entityId?: string;
}

export interface CodeGraph {
  entities: Map<string, CodeEntity>;
  /** Edges grouped by dependency id: "who depends on X?" */
  incoming: Map<string, CodeEdge[]>;
  outgoing: Map<string, CodeEdge[]>;
  entitiesByFile: Map<string, CodeEntity[]>;
  parseErrors: { file: string; line: number; message: string }[];
  /** Property/identifier calls on values whose type is unknown. */
  unresolvedCalls: NamedSite[];
  unresolvedImports: NamedSite[];
  dynamicAccesses: (NamedSite & { targetId?: string })[];
  /** `prefix` is the fixed beginning of the loaded path, relative to the repository, when there is one. */
  dynamicImports: (NamedSite & { prefix?: string })[];
  /** `receiver` is the object the event is sent on or listened to. */
  eventSites: (NamedSite & { direction: 'emit' | 'on'; receiver: string })[];
  /** `app.set('key', ..)` and `app.get('key')`: state shared through the web framework. */
  appSettings: (NamedSite & { direction: 'set' | 'get' })[];
  unmountedRoutes: string[];
  /** HTTP calls whose URL did not match any route in the repository. */
  unmatchedHttpCalls: NamedSite[];
  /** test file -> repository files it replaces with mocks */
  mocks: Map<string, Set<string>>;
}

export interface LineChange {
  type: 'added' | 'deleted' | 'modified';
  oldLine?: number;
  newLine?: number;
  before?: string;
  after?: string;
}

export type EntityChangeType =
  | 'added'
  | 'deleted'
  | 'renamed'
  | 'signature'
  | 'body'
  | 'value'
  | 'type'
  | 'unspecified';

export interface ChangedEntity {
  entity: CodeEntity;
  change: EntityChangeType;
  /** Set for renames. */
  newName?: string;
  /** What exactly changed, in plain words. */
  details: string[];
  /** True when existing references can stop working rather than just behave differently. */
  contractChange: boolean;
  lines: LineChange[];
}

export interface FileChange {
  path: string;
  before: string | null;
  after: string | null;
}

export interface PathStep {
  entityId: string;
  name: string;
  kind: EntityKind;
  file: string;
  line: number;
  /** How this step depends on the next one. Absent on the last step (the changed entity). */
  via?: { kind: EdgeKind; description: string; file: string; line: number; snippet: string; confidence: Confidence };
}

export interface ImpactItem {
  entityId: string;
  name: string;
  qualifiedName: string;
  kind: EntityKind;
  file: string;
  line: number;
  endLine: number;
  impact: 'DIRECT' | 'INDIRECT';
  depth: number;
  effect: 'breaking' | 'behavioral' | 'type';
  confidence: Confidence;
  isTest: boolean;
  /** One sentence: why this item is affected. */
  reason: string;
  /** From this item down to the changed entity. */
  path: PathStep[];
  routePaths?: string[];
  httpMethod?: string;
  compilerErrors?: string[];
  /** True when the item only breaks because its file can no longer be loaded or its endpoint can no longer be reached. */
  unreachable?: boolean;
}

/** A file that stops working as a whole because of the change. */
export interface LoadFailure {
  file: string;
  kind: 'syntax' | 'missing-file' | 'missing-package' | 'missing-export' | 'undefined-name' | 'imports-broken-file';
  /** What goes wrong, in plain words. */
  cause: string;
  line: number;
  /** Files from this one down to the file where the problem is. */
  chain: string[];
  /** Nothing imports this file: it is where a server, a page or a script starts. */
  isEntry: boolean;
  isTest: boolean;
}

export interface CompilerFinding {
  file: string;
  /** Line in the file as it is now, or in the edited text when `isNewLine` is set. */
  line: number;
  isNewLine?: boolean;
  code: string;
  message: string;
  snippet: string;
  entityId?: string;
}

export interface ChangeImpactAnalysis {
  mode: 'edit' | 'git' | 'described';
  status: 'complete' | 'partial';
  semanticChange: boolean;
  summary: string;
  changedFiles: { path: string; status: 'added' | 'deleted' | 'modified'; lines: LineChange[] }[];
  changedEntities: {
    entityId: string;
    name: string;
    qualifiedName: string;
    kind: EntityKind;
    file: string;
    line: number;
    endLine: number;
    change: EntityChangeType;
    newName?: string;
    details: string[];
    contractChange: boolean;
    exported: boolean;
    lines: LineChange[];
  }[];
  direct: ImpactItem[];
  indirect: ImpactItem[];
  affectedFiles: { path: string; depth: number; impact: 'CHANGED' | 'DIRECT' | 'INDIRECT'; entities: string[]; reason: string }[];
  affectedApis: ImpactItem[];
  affectedTests: ImpactItem[];
  compilerFindings: CompilerFinding[];
  loadFailures: LoadFailure[];
  graph: {
    nodes: { id: string; role: 'CHANGED' | 'DIRECT' | 'INDIRECT'; depth: number }[];
    edges: { from: string; to: string; kind: EdgeKind; description: string; file: string; line: number; confidence: Confidence }[];
  };
  limitations: Limitation[];
  stats: { filesAnalyzed: number; entities: number; edges: number; graphBuildMs: number; graphReused: boolean; analysisMs: number };
}
