export interface ApiEndpoint {
  id: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  path: string;
  group: 'Auth' | 'Workspaces' | 'Projects' | 'Telemetry';
  description: string;
  authRequired: boolean;
  requestBody?: string;
  responsePayload: string;
}

export interface DbTable {
  name: string;
  description: string;
  rowCount: string;
  columns: {
    name: string;
    type: string;
    isPk?: boolean;
    isFk?: boolean;
    nullable?: boolean;
  }[];
  indexes: string[];
}

export interface DependencyNode {
  id: string;
  label: string;
  type: 'component' | 'context' | 'service' | 'package' | 'page';
  imports: string[];
  exports: string[];
}

export const mockApiEndpoints: ApiEndpoint[] = [
  {
    id: 'api_1',
    method: 'GET',
    path: '/api/v2/workspaces',
    group: 'Workspaces',
    description: 'Retrieve all active engineering workspaces for current organization session.',
    authRequired: true,
    responsePayload: JSON.stringify({
      workspaces: [
        { id: 'ws_01', name: 'DevMind Core Platform', region: 'us-east-1', plan: 'Enterprise OS' }
      ]
    }, null, 2),
  },
  {
    id: 'api_2',
    method: 'POST',
    path: '/api/v2/projects',
    group: 'Projects',
    description: 'Provision new engineering project repository & initialize AST graph index.',
    authRequired: true,
    requestBody: JSON.stringify({
      name: 'Passkey Identity Engine',
      framework: 'React 18',
      language: 'TypeScript',
      repoUrl: 'https://github.com/devmind-os/passkey-auth'
    }, null, 2),
    responsePayload: JSON.stringify({
      id: 'prj_passkey_01',
      status: 'provisioned',
      aiIndexingProgress: 100
    }, null, 2),
  },
  {
    id: 'api_3',
    method: 'GET',
    path: '/api/v2/telemetry/traces',
    group: 'Telemetry',
    description: 'Stream real-time eBPF distributed traces across service mesh.',
    authRequired: true,
    responsePayload: JSON.stringify({
      traces: [
        { spanId: 'sp_9402', service: 'auth-gateway', latencyMs: 8.4, status: '200 OK' }
      ]
    }, null, 2),
  },
  {
    id: 'api_4',
    method: 'POST',
    path: '/api/v2/auth/session/login',
    group: 'Auth',
    description: 'Authenticate user session via WebAuthn passkeys or master key token.',
    authRequired: false,
    requestBody: JSON.stringify({
      email: 'alex.rivera@devmind.os',
      authMethod: 'webauthn_passkey'
    }, null, 2),
    responsePayload: JSON.stringify({
      token: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
      expiresIn: '24h'
    }, null, 2),
  },
];

export const mockDbTables: DbTable[] = [
  {
    name: 'users',
    description: 'Platform engineers and staff architects.',
    rowCount: '1,420 rows',
    columns: [
      { name: 'id', type: 'UUID', isPk: true },
      { name: 'email', type: 'VARCHAR(255)', nullable: false },
      { name: 'name', type: 'VARCHAR(255)', nullable: false },
      { name: 'role', type: 'VARCHAR(50)', nullable: false },
      { name: 'created_at', type: 'TIMESTAMP WITH TIME ZONE' },
    ],
    indexes: ['users_email_idx', 'users_role_idx'],
  },
  {
    name: 'workspaces',
    description: 'Isolated engineering clusters.',
    rowCount: '64 rows',
    columns: [
      { name: 'id', type: 'UUID', isPk: true },
      { name: 'name', type: 'VARCHAR(255)', nullable: false },
      { name: 'slug', type: 'VARCHAR(255)', nullable: false },
      { name: 'owner_id', type: 'UUID', isFk: true },
      { name: 'region', type: 'VARCHAR(50)' },
    ],
    indexes: ['workspaces_slug_idx'],
  },
  {
    name: 'projects',
    description: 'Software repositories and project modules.',
    rowCount: '280 rows',
    columns: [
      { name: 'id', type: 'UUID', isPk: true },
      { name: 'workspace_id', type: 'UUID', isFk: true },
      { name: 'name', type: 'VARCHAR(255)', nullable: false },
      { name: 'framework', type: 'VARCHAR(100)' },
      { name: 'repo_url', type: 'TEXT' },
      { name: 'health_score', type: 'INTEGER' },
    ],
    indexes: ['projects_workspace_idx'],
  },
  {
    name: 'commits',
    description: 'Git commit history logs and AST diffs.',
    rowCount: '42,800 rows',
    columns: [
      { name: 'id', type: 'UUID', isPk: true },
      { name: 'project_id', type: 'UUID', isFk: true },
      { name: 'hash', type: 'VARCHAR(40)', nullable: false },
      { name: 'author_id', type: 'UUID', isFk: true },
      { name: 'message', type: 'TEXT' },
      { name: 'created_at', type: 'TIMESTAMP WITH TIME ZONE' },
    ],
    indexes: ['commits_hash_idx', 'commits_project_idx'],
  },
];

export const mockDependencyNodes: DependencyNode[] = [
  {
    id: 'node_app',
    label: 'App.tsx',
    type: 'page',
    imports: ['AuthContext', 'ThemeContext', 'AppLayout', 'ReactRouter'],
    exports: ['App'],
  },
  {
    id: 'node_auth',
    label: 'AuthContext.tsx',
    type: 'context',
    imports: ['mockData', 'UserType', 'WorkspaceType'],
    exports: ['AuthProvider', 'useAuth'],
  },
  {
    id: 'node_theme',
    label: 'ThemeContext.tsx',
    type: 'context',
    imports: ['ReactState'],
    exports: ['ThemeProvider', 'useOSTheme'],
  },
  {
    id: 'node_header',
    label: 'Header.tsx',
    type: 'component',
    imports: ['useAuth', 'useOSTheme', 'Button', 'Badge'],
    exports: ['Header'],
  },
  {
    id: 'node_sidebar',
    label: 'DockSidebar.tsx',
    type: 'component',
    imports: ['useOSTheme', 'NavLink', 'FramerMotion'],
    exports: ['DockSidebar'],
  },
  {
    id: 'node_lucide',
    label: 'lucide-react',
    type: 'package',
    imports: [],
    exports: ['Cpu', 'Terminal', 'Search', 'Layers', 'GitBranch'],
  },
];

export const mockRepoInsights = {
  largestFiles: [
    { path: 'src/data/mockData.ts', size: '24.8 KB', lines: 340 },
    { path: 'src/components/layout/DockSidebar.tsx', size: '18.2 KB', lines: 245 },
    { path: 'src/pages/DashboardOverviewPage.tsx', size: '16.4 KB', lines: 210 },
    { path: 'src/components/layout/Header.tsx', size: '14.1 KB', lines: 180 },
  ],
  mostChangedFiles: [
    { path: 'src/App.tsx', commits: 42, churn: '+142 / -18' },
    { path: 'src/components/layout/DockSidebar.tsx', commits: 38, churn: '+98 / -12' },
    { path: 'src/context/ThemeContext.tsx', commits: 29, churn: '+64 / -8' },
    { path: 'src/components/ui/Card.tsx', commits: 24, churn: '+45 / -5' },
  ],
  contributors: [
    { name: 'Alex Rivera', role: 'Staff Architect', commits: 420 },
    { name: 'Sarah Chen', role: 'Staff Security Engineer', commits: 310 },
    { name: 'Marcus Vance', role: 'DevOps Lead', commits: 280 },
    { name: 'Elena Rostova', role: 'Backend Architect', commits: 190 },
  ],
};
