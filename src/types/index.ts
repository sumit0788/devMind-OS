export interface User {
  id: string;
  name: string;
  email: string;
  avatar?: string | null;
  provider: 'google' | 'github' | 'jwt' | 'guest';
  googleId?: string;
  githubId?: string;
  role: string;
  workspace?: string;
}

export interface Workspace {
  id: string;
  name: string;
  slug: string;
  plan: 'Enterprise OS' | 'Team Pro' | 'Developer';
  membersCount: number;
  status: 'active' | 'synced';
  region: string;
  logo?: string;
  storageQuota?: string;
}

export interface Organization {
  id: string;
  name: string;
  slug: string;
  logo: string;
  plan: string;
  membersCount: number;
  owner: string;
}

export interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: 'Owner' | 'Admin' | 'Developer' | 'Viewer';
  status: 'active' | 'invited';
  projectsCount: number;
  lastActive: string;
}

export interface Project {
  id: string;
  name: string;
  slug: string;
  description: string;
  visibility: 'public' | 'private' | 'internal';
  techStack: string[];
  framework: string;
  language: string;
  repoUrl: string;
  tags: string[];
  deployEnv: string;
  healthScore: number;
  branchesCount: number;
  commitsCount: number;
  updatedAt: string;
  aiIndexingProgress: number;
}

export interface Commit {
  id: string;
  hash: string;
  author: {
    name: string;
  };
  message: string;
  branch: string;
  timestamp: string;
  stats: {
    additions: number;
    deletions: number;
  };
}

export interface RepoStats {
  loc: string;
  languageDist: {
    language: string;
    percentage: number;
    color: string;
  }[];
  healthScore: number;
  openPRs: number;
  codeCoverage: string;
}

export interface SystemMetric {
  id: string;
  label: string;
  value: string;
  change: string;
  isPositive: boolean;
  unit?: string;
  sparkline: number[];
}

export interface ActivityLog {
  id: string;
  user: {
    name: string;
    role: string;
  };
  action: string;
  target: string;
  type: 'commit' | 'deploy' | 'agent' | 'incident' | 'environment';
  timestamp: string;
  status: 'completed' | 'running' | 'warning' | 'failed';
}

export interface ServiceHealth {
  id: string;
  name: string;
  category: 'API Gateway' | 'Microservice' | 'Database' | 'AI Swarm' | 'Cache';
  uptime: string;
  latency: string;
  errorRate: string;
  status: 'healthy' | 'degraded' | 'critical';
  requestsPerSec: number;
}

export interface CommandItem {
  id: string;
  title: string;
  description: string;
  category: 'Navigation' | 'Actions' | 'Workspaces' | 'System';
  shortcut?: string;
  path?: string;
}
