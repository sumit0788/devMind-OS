/** Response of POST /api/v1/twin/simulate. Mirrors server/src/twin/impact/types.ts. */

export interface SourceLocation {
  file: string;
  line: number;
  snippet?: string;
}

export interface LineChange {
  type: 'added' | 'deleted' | 'modified';
  oldLine?: number;
  newLine?: number;
  before?: string;
  after?: string;
}

export interface PathStep {
  entityId: string;
  name: string;
  kind: string;
  file: string;
  line: number;
  via?: { kind: string; description: string; file: string; line: number; snippet: string; confidence: Confidence };
}

export type Confidence = 'high' | 'medium' | 'low';

export interface ImpactItem {
  entityId: string;
  name: string;
  qualifiedName: string;
  kind: string;
  file: string;
  line: number;
  endLine: number;
  impact: 'DIRECT' | 'INDIRECT';
  depth: number;
  effect: 'breaking' | 'behavioral' | 'type';
  confidence: Confidence;
  isTest: boolean;
  reason: string;
  path: PathStep[];
  routePaths?: string[];
  httpMethod?: string;
  compilerErrors?: string[];
  /** Breaks only because its file can no longer be loaded or its endpoint no longer answers. */
  unreachable?: boolean;
}

/** A file that stops working as a whole because of the change. */
export interface LoadFailure {
  file: string;
  kind: 'syntax' | 'missing-file' | 'missing-package' | 'missing-export' | 'undefined-name' | 'imports-broken-file';
  cause: string;
  line: number;
  /** Files from this one down to the file where the problem is. */
  chain: string[];
  isEntry: boolean;
  isTest: boolean;
}

export interface ChangedEntity {
  entityId: string;
  name: string;
  qualifiedName: string;
  kind: string;
  file: string;
  line: number;
  endLine: number;
  change: 'added' | 'deleted' | 'renamed' | 'signature' | 'body' | 'value' | 'type' | 'unspecified';
  newName?: string;
  details: string[];
  contractChange: boolean;
  exported: boolean;
  lines: LineChange[];
}

export interface AffectedFile {
  path: string;
  depth: number;
  impact: 'CHANGED' | 'DIRECT' | 'INDIRECT';
  entities: string[];
  reason: string;
}

export interface GraphEdge {
  from: string;
  to: string;
  kind: string;
  description: string;
  file: string;
  line: number;
  confidence: Confidence;
}

export interface ChangeImpactAnalysis {
  mode: 'edit' | 'git' | 'described';
  status: 'complete' | 'partial';
  semanticChange: boolean;
  summary: string;
  changedFiles: { path: string; status: 'added' | 'deleted' | 'modified'; lines: LineChange[] }[];
  changedEntities: ChangedEntity[];
  direct: ImpactItem[];
  indirect: ImpactItem[];
  affectedFiles: AffectedFile[];
  affectedApis: ImpactItem[];
  affectedTests: ImpactItem[];
  /** `line` counts in the file as it is now, or in the edited text when `isNewLine` is set. */
  compilerFindings: { file: string; line: number; isNewLine?: boolean; code: string; message: string; snippet: string; entityId?: string }[];
  loadFailures: LoadFailure[];
  graph: { nodes: { id: string; role: 'CHANGED' | 'DIRECT' | 'INDIRECT'; depth: number }[]; edges: GraphEdge[] };
  /** `open` ones can hide impact and need a person to decide; the others are notes. */
  limitations: { code: string; message: string; open: boolean; locations?: SourceLocation[] }[];
  stats: { filesAnalyzed: number; entities: number; edges: number; graphBuildMs: number; graphReused: boolean; analysisMs: number };
}

export type RiskCategory = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface RiskAssessment {
  score: number;
  category: RiskCategory;
  finalVerdict: 'APPROVE' | 'NEEDS REVIEW' | 'REQUEST CHANGES';
  impactSummary: {
    directCallersCount: number;
    transitiveDependentsCount: number;
    apiRoutesAffectedCount: number;
    testsAffectedCount: number;
    securityPathsAffectedCount: number;
    totalFilesAffected: number;
    maxDepth: number;
  };
  factors: { label: string; points: number; maxPoints: number; measuredDetail: string; source: string; evidence: string[] }[];
  recommendedActions: { kind: 'fix' | 'test' | 'review'; text: string; file?: string; line?: number }[];
}

export interface SimulationDetails {
  impact: { target: { name: string; path: string; line?: number }; analysis: ChangeImpactAnalysis };
  risk: RiskAssessment;
}

/** What is sent to the engine. */
export type ChangeRequest = { filePath: string; modifiedSource: string } | { filePath: string; deleteFile: true };

export type ItemRisk = 'HIGH' | 'MEDIUM' | 'LOW';

/** Per-item risk follows from what the engine established: expected breakage, changed behaviour, or a weaker link. */
export function itemRisk(item: ImpactItem): ItemRisk {
  if (item.effect === 'breaking' || item.compilerErrors?.length) return 'HIGH';
  return item.effect === 'type' || item.confidence === 'low' ? 'LOW' : 'MEDIUM';
}

const KIND_LABELS: Record<string, string> = { ui_route: 'page', style: 'CSS rule', module: 'file' };

export const kindLabel = (kind: string) => KIND_LABELS[kind] || kind;

export const FUNCTION_KINDS = new Set(['function', 'component', 'hook', 'method', 'class']);
