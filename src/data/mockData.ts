import type { User, Workspace, SystemMetric, ActivityLog, ServiceHealth, CommandItem } from '../types';

export const currentUser: User = {
  id: 'usr_guest_01',
  name: 'Sumit Pandey',
  email: 'sumitpandey7820@gmail.com',
  provider: 'guest',
  role: 'Senior Software Architect',
  workspace: 'DevMind Core Platform',
};

export const workspaces: Workspace[] = [
  {
    id: 'ws_01',
    name: 'DevMind Core Platform',
    slug: 'devmind-core',
    plan: 'Enterprise OS',
    membersCount: 42,
    status: 'active',
    region: 'us-east-1 (N. Virginia)',
  },
  {
    id: 'ws_02',
    name: 'Payments & Auth Engine',
    slug: 'payments-auth',
    plan: 'Enterprise OS',
    membersCount: 18,
    status: 'synced',
    region: 'eu-west-1 (Ireland)',
  },
  {
    id: 'ws_03',
    name: 'AI Agent Swarm Cluster',
    slug: 'ai-swarm',
    plan: 'Enterprise OS',
    membersCount: 12,
    status: 'active',
    region: 'us-west-2 (Oregon)',
  },
];

export const systemMetrics: SystemMetric[] = [
  {
    id: 'm1',
    label: 'Engine Velocity',
    value: '4,280',
    change: '+18.4%',
    isPositive: true,
    unit: 'commits/wk',
    sparkline: [25, 32, 38, 45, 42, 58, 65, 78],
  },
  {
    id: 'm2',
    label: 'System Availability',
    value: '99.994%',
    change: '+0.002%',
    isPositive: true,
    unit: 'p99 SLA',
    sparkline: [99.98, 99.99, 99.99, 99.994, 99.994, 99.994, 99.994, 99.994],
  },
  {
    id: 'm3',
    label: 'Ephemeral DevBoxes',
    value: '64 Active',
    change: '+8 box',
    isPositive: true,
    unit: 'instances',
    sparkline: [40, 48, 52, 55, 60, 58, 62, 64],
  },
  {
    id: 'm4',
    label: 'Mean Time to Resolution',
    value: '2.4 min',
    change: '-34.2%',
    isPositive: true,
    unit: 'MTTR',
    sparkline: [12, 9.5, 7.2, 5.0, 4.1, 3.2, 2.8, 2.4],
  },
];

export const activityLogs: ActivityLog[] = [
  {
    id: 'act_101',
    user: {
      name: 'Sarah Chen',
      role: 'Staff Security Engineer',
    },
    action: 'Merged PR #1402 • Migrated Redis Cluster to TLS v1.3 with Zero Downtime',
    target: 'infra-redis-mesh',
    type: 'commit',
    timestamp: '2 mins ago',
    status: 'completed',
  },
  {
    id: 'act_102',
    user: {
      name: 'Marcus Vance',
      role: 'DevOps Lead',
    },
    action: 'Provisioned High-GPU DevBox (64 vCPU, 256GB RAM, NVIDIA H100)',
    target: 'devbox-ai-training-04',
    type: 'environment',
    timestamp: '14 mins ago',
    status: 'running',
  },
  {
    id: 'act_103',
    user: {
      name: 'Elena Rostova',
      role: 'Backend Architect',
    },
    action: 'Deployed canary release v4.12.0 to EU-Central-1 cluster',
    target: 'api-gateway-service',
    type: 'deploy',
    timestamp: '38 mins ago',
    status: 'completed',
  },
  {
    id: 'act_104',
    user: {
      name: 'David Kim',
      role: 'Site Reliability Engineer',
    },
    action: 'Mitigated synthetic spike on Auth Service (auto-scaled 4 -> 16 pods)',
    target: 'auth-identity-provider',
    type: 'incident',
    timestamp: '1 hr ago',
    status: 'warning',
  },
];

export const serviceHealthList: ServiceHealth[] = [
  {
    id: 'srv_1',
    name: 'Auth & Identity Gateway',
    category: 'API Gateway',
    uptime: '99.999%',
    latency: '8.4 ms',
    errorRate: '0.001%',
    status: 'healthy',
    requestsPerSec: 14200,
  },
  {
    id: 'srv_2',
    name: 'Payment Ledger Engine',
    category: 'Microservice',
    uptime: '100%',
    latency: '14.2 ms',
    errorRate: '0.000%',
    status: 'healthy',
    requestsPerSec: 6800,
  },
  {
    id: 'srv_3',
    name: 'Vector Embeddings Indexer',
    category: 'AI Swarm',
    uptime: '99.94%',
    latency: '34.8 ms',
    errorRate: '0.042%',
    status: 'healthy',
    requestsPerSec: 2450,
  },
  {
    id: 'srv_4',
    name: 'Telemetry Event Stream',
    category: 'Database',
    uptime: '99.88%',
    latency: '62.1 ms',
    errorRate: '0.120%',
    status: 'degraded',
    requestsPerSec: 48900,
  },
];

export const commandItems: CommandItem[] = [
  {
    id: 'cmd_1',
    title: 'Go to Overview Dashboard',
    description: 'System metrics, active repository telemetry, commit stream & status',
    category: 'Navigation',
    shortcut: 'G O',
    path: '/app/overview',
  },
  {
    id: 'cmd_history',
    title: 'Go to Repository History',
    description: 'Browse persisted repository scans and historical analyses',
    category: 'Navigation',
    shortcut: 'G H',
    path: '/app/history',
  },
  {
    id: 'cmd_arch',
    title: 'Go to Architecture Topology',
    description: 'Structural decomposition, system layering & data flow diagram',
    category: 'Navigation',
    shortcut: 'G A',
    path: '/app/architecture',
  },
  {
    id: 'cmd_chat',
    title: 'Go to AI Architecture Chat',
    description: 'Interactive repository Q&A and pair-programming assistant',
    category: 'Navigation',
    shortcut: 'G C',
    path: '/app/ai-chat',
  },
  {
    id: 'cmd_settings',
    title: 'Go to Settings',
    description: 'Configure active workspace and platform preferences',
    category: 'Navigation',
    shortcut: 'G S',
    path: '/app/settings',
  },
  {
    id: 'cmd_6',
    title: 'Sign Out / Lock Session',
    description: 'Lock DevMind OS session and return to Auth screen',
    category: 'Actions',
    shortcut: '⌘ L',
    path: '/login',
  },
];
