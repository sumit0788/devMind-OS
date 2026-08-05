export interface AiSkillAgent {
  id: string;
  name: string;
  role: string;
  category: 'Architecture' | 'Backend' | 'Frontend' | 'Database' | 'Security' | 'Testing' | 'Docs' | 'DevOps';
  avatar: string;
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
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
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
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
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
    avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&auto=format&fit=crop&q=80',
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
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80',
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
    avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80',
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
    avatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=150&auto=format&fit=crop&q=80',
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
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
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
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
    description: 'Manages Kubernetes EKS Helm charts, Terraform infrastructure, and canary deploys.',
    specialties: ['Kubernetes EKS', 'Terraform', 'Canary Rollouts'],
    confidenceScore: 99.7,
    queriesAnswered: 2410,
  },
];

export const mockPipelineStages: PipelineStage[] = [
  { id: 1, name: 'Repository Intake', description: 'AST parsing and directory structure scanning.', status: 'completed', metrics: '184 Files Scanned' },
  { id: 2, name: 'AST Code Parser', description: 'Extracting functions, exports, imports & classes.', status: 'completed', metrics: '4,280 Symbols Parsed' },
  { id: 3, name: 'Knowledge Graph Build', description: 'Constructing cross-module dependency topology.', status: 'completed', metrics: '1,420 Graph Edges' },
  { id: 4, name: 'Vector Embeddings', description: 'Generating 1,024-dimensional semantic code vectors.', status: 'completed', metrics: '100% Vectorized' },
  { id: 5, name: 'Reasoning Engine', description: 'Synthesizing architectural implications & impact.', status: 'completed', metrics: '99.4% Confidence' },
  { id: 6, name: 'Explainable Answer', description: 'Generating code citations, evidence & diff previews.', status: 'completed', metrics: 'Verified' },
];

export const mockReasoningSteps: ReasoningStep[] = [
  { step: 1, title: 'AST Graph Traversal', detail: 'Parsed `src/App.tsx` and resolved dependency imports to `AuthContext.tsx` and `ThemeContext.tsx`.', fileRef: 'src/App.tsx#L1-L25', confidence: 99.8 },
  { step: 2, title: 'Vector Semantic Lookup', detail: 'Found matching semantic vector cluster for session authentication token validation.', fileRef: 'src/context/AuthContext.tsx#L40-L80', confidence: 99.6 },
  { step: 3, title: 'Security & SLA Verification', detail: 'Verified zero unhandled exceptions in state transition loop.', fileRef: 'src/components/layout/Header.tsx#L12-L45', confidence: 99.2 },
];

export const mockSavedPrompts = [
  'How does Auth session validation flow to the active workspace state?',
  'Analyze potential security risks in the project dependency tree.',
  'Generate zero-downtime database migration plan for `users` table.',
  'Explain microservice communication topology between Gateway and DB.',
];
