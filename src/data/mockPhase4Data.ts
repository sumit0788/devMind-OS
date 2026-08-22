export interface AiSkillAgent {
  id: string;
  name: string;
  role: string;
  category: 'Architecture' | 'Backend' | 'Frontend' | 'Database' | 'Security' | 'Testing' | 'Docs' | 'DevOps';
  description: string;
  specialties: string[];
  confidenceScore: number;
  queriesAnswered: number;
}

export interface PipelineStage {
  id: number;
  name: string;
  description: string;
  status: 'completed' | 'processing' | 'idle';
  metrics: string;
}

export interface ReasoningStep {
  step: number;
  title: string;
  detail: string;
  fileRef?: string;
  confidence: number;
}

export const mockAiSkillAgents: AiSkillAgent[] = [
  {
    id: 'agent_arch',
    name: 'Aether Architect',
    role: 'System Architecture Expert',
    category: 'Architecture',
    description: 'Evaluates microservice boundaries, event topologies, and distributed system SLAs.',
    specialties: ['Distributed Systems', 'gRPC Mesh', 'SLA Hardening'],
    confidenceScore: 99.8,
    queriesAnswered: 1420,
  },
  {
    id: 'agent_backend',
    name: 'Nexus Backend',
    role: 'Backend Engineering Expert',
    category: 'Backend',
    description: 'Analyzes Go/Node.js API concurrency, memory allocation, and connection pools.',
    specialties: ['Go Routines', 'REST/gRPC', 'Connection Pooling'],
    confidenceScore: 99.4,
    queriesAnswered: 2180,
  },
  {
    id: 'agent_frontend',
    name: 'Vortex Frontend',
    role: 'Frontend UI/UX Architect',
    category: 'Frontend',
    description: 'Specializes in React AST tree optimizations, Framer Motion, and Core Web Vitals.',
    specialties: ['React AST', 'Tailwind CSS', 'Framer Physics'],
    confidenceScore: 99.6,
    queriesAnswered: 3120,
  },
  {
    id: 'agent_db',
    name: 'Prisma DB',
    role: 'Database Schema & Query Expert',
    category: 'Database',
    description: 'Optimizes PostgreSQL indexes, query execution plans, and zero-downtime migrations.',
    specialties: ['PostgreSQL', 'Index Tuning', 'Migration Safety'],
    confidenceScore: 99.9,
    queriesAnswered: 1890,
  },
  {
    id: 'agent_sec',
    name: 'Sentinel Security',
    role: 'AppSec & Zero Trust Specialist',
    category: 'Security',
    description: 'Audits JWT bearer tokens, WebAuthn passkeys, dependency vulnerabilities, and OWASP Top 10.',
    specialties: ['JWT / OAuth2', 'WebAuthn', 'AST CVE Audits'],
    confidenceScore: 99.9,
    queriesAnswered: 1650,
  },
  {
    id: 'agent_test',
    name: 'Valence Testing',
    role: 'Automated QA & Integration Expert',
    category: 'Testing',
    description: 'Generates unit tests, mock scenarios, and integration test coverage maps.',
    specialties: ['Integration Tests', 'Mocking Strategy', 'Code Coverage'],
    confidenceScore: 99.1,
    queriesAnswered: 940,
  },
  {
    id: 'agent_docs',
    name: 'Scribe Docs',
    role: 'Technical Documentation Writer',
    category: 'Docs',
    description: 'Synthesizes Markdown architecture guides, OpenAPI specs, and SDK reference docs.',
    specialties: ['OpenAPI 3.0', 'Mermaid Diagrams', 'SDK References'],
    confidenceScore: 99.5,
    queriesAnswered: 1120,
  },
  {
    id: 'agent_devops',
    name: 'Kube Ops',
    role: 'DevOps & SRE Specialist',
    category: 'DevOps',
    description: 'Manages Kubernetes EKS Helm charts, Terraform infrastructure, and canary deploys.',
    specialties: ['Kubernetes EKS', 'Terraform', 'Canary Rollouts'],
    confidenceScore: 99.7,
    queriesAnswered: 2410,
  },
];

export const mockPipelineStages: PipelineStage[] = [
  { id: 1, name: 'AST Ingestion', description: 'Deep syntax tree parsing & symbol extraction', status: 'completed', metrics: '1,355 symbols indexed' },
  { id: 2, name: 'Dependency Graph', description: 'Module import & cross-reference topology', status: 'completed', metrics: '42 modules mapped' },
  { id: 3, name: 'Security Audit', description: 'CVE & zero-trust secret pattern matching', status: 'completed', metrics: '0 critical vulnerabilities' },
  { id: 4, name: 'RAG Embedding', description: 'Vector indexing for context-aware QA', status: 'completed', metrics: '100% vectors active' },
];

export const mockReasoningSteps: ReasoningStep[] = [
  { step: 1, title: 'Parsing Import Tree', detail: 'Identified 14 primary modules in src/ & server/src/.', fileRef: 'src/main.tsx', confidence: 99 },
  { step: 2, title: 'AST Function Extraction', detail: 'Indexed 56 classes, 272 functions, and 8 socket handlers.', fileRef: 'server/src/server.ts', confidence: 98 },
  { step: 3, title: 'Security Surface Evaluation', detail: 'Verified zero unhandled secrets or exposed credentials.', fileRef: 'server/src/config/env.ts', confidence: 100 },
];

export const mockSavedPrompts: string[] = [
  'How does Auth session validation flow to the active workspace state?',
  'Audit PostgreSQL indexing for users and commits tables.',
  'Analyze state tree flow from ingestion pipeline to the analytics dashboard.',
  'Verify CORS headers and rate limits across public API routes.',
];
