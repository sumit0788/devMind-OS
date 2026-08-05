import React, { useState } from 'react';
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';
import {
  Cpu,
  Server,
  Code,
  Layers,
  Database,
  Zap,
  ArrowRight,
  ShieldCheck,
  Box,
  Sparkles,
  X,
} from 'lucide-react';

export interface ArchTierNode {
  id: string;
  tier: number;
  name: string;
  category: 'Frontend' | 'API' | 'Controller' | 'Service' | 'Database' | 'Redis';
  tech: string;
  icon: any;
  status: string;
  latency: string;
  description: string;
  files: string[];
  functions: string[];
  dependencies: string[];
  imports: string[];
  exports: string[];
}

export const SystemArchitectureView: React.FC = () => {
  const [selectedNode, setSelectedNode] = useState<ArchTierNode | null>(null);
  const [inspectorTab, setInspectorTab] = useState<'functions' | 'dependencies' | 'imports' | 'exports'>('functions');

  const archNodes: ArchTierNode[] = [
    {
      id: 'tier_1_frontend',
      tier: 1,
      name: 'Frontend UI Shell',
      category: 'Frontend',
      tech: 'React 18 + Vite + Tailwind CSS',
      icon: Cpu,
      status: 'Optimal',
      latency: '2.4ms',
      description: 'Cyber-minimalist desktop shell built with React 18 SPA, Vite 8, and Framer Motion 60fps micro-animations.',
      files: ['src/App.tsx', 'src/pages/DashboardOverviewPage.tsx', 'src/components/layout/Header.tsx', 'src/hooks/useRealIntelligence.ts'],
      functions: ['AppLayout()', 'useRealIntelligence()', 'toggleCommandK()', 'handleAgentDispatch()', 'fetchLiveIntelligence()'],
      dependencies: ['react', 'react-dom', 'react-router-dom', 'framer-motion', 'lucide-react', 'clsx', 'socket.io-client'],
      imports: ["import React from 'react'", "import { DevMindApi } from '../services/api'", "import { socketService } from '../services/socket'"],
      exports: ['export const App', 'export const Header', 'export const DashboardOverviewPage', 'export const useRealIntelligence'],
    },
    {
      id: 'tier_2_api',
      tier: 2,
      name: 'API Gateway & Router',
      category: 'API',
      tech: 'Express REST Routes + Socket.IO',
      icon: Server,
      status: 'Healthy',
      latency: '4.2ms',
      description: 'Express REST API routes & Socket.IO telemetry gateway handling JWT authentication and BullMQ scan intake.',
      files: ['server/src/server.ts', 'server/src/routes/intelligence.routes.ts', 'server/src/routes/auth.routes.ts', 'server/src/routes/agents.routes.ts'],
      functions: ['initExpressApp()', 'registerSocketEvents()', 'authenticateJwt()', 'triggerScan()', 'askReasoningQuestion()'],
      dependencies: ['express', 'cors', 'helmet', 'express-rate-limit', 'socket.io', 'passport'],
      imports: ["import { Router } from 'express'", "import { IntelligenceController } from '../controllers/intelligence.controller.js'", "import { authenticateJwt } from '../middleware/auth.middleware.js'"],
      exports: ['export default router', 'export const server', 'export const io'],
    },
    {
      id: 'tier_3_controller',
      tier: 3,
      name: 'Controller Layer',
      category: 'Controller',
      tech: 'Express MVC Controllers + Zod',
      icon: Code,
      status: 'Optimal',
      latency: '6.1ms',
      description: 'MVC Controller handlers parsing incoming request payloads, validating Zod schemas, and returning formatted JSON responses.',
      files: ['server/src/controllers/intelligence.controller.ts', 'server/src/controllers/auth.controller.ts', 'server/src/controllers/agent.controller.ts'],
      functions: ['IntelligenceController.getStats()', 'IntelligenceController.getAstSymbols()', 'IntelligenceController.getAIRadar()', 'AuthController.googleCallback()'],
      dependencies: ['zod', 'path', 'fs', 'express'],
      imports: ["import { RepoScanner } from '../intelligence/scanner/repoScanner.js'", "import { AstParser } from '../intelligence/ast/astParser.js'", "import { AIRadarEngine } from '../intelligence/radar/aiRadarEngine.js'"],
      exports: ['export class IntelligenceController', 'export class AuthController', 'export class AgentController'],
    },
    {
      id: 'tier_4_service',
      tier: 4,
      name: 'Service & AI Reasoning Engine',
      category: 'Service',
      tech: 'Babel AST + 1,024-Dim Cosine Vector RAG',
      icon: Layers,
      status: 'Healthy',
      latency: '8.4ms',
      description: 'Core intelligence layer parsing Babel AST code symbols, generating 1,024-dim Cosine embeddings, and orchestrating 8 AI domain agents.',
      files: ['server/src/intelligence/ast/astParser.ts', 'server/src/intelligence/embeddings/embeddingService.ts', 'server/src/intelligence/radar/aiRadarEngine.ts', 'server/src/intelligence/reasoning/reasoningEngine.ts'],
      functions: ['AstParser.parseFile()', 'EmbeddingService.generateEmbedding()', 'EmbeddingService.cosineSimilarity()', 'AIRadarEngine.computeRadarReport()', 'ReasoningEngine.ask()'],
      dependencies: ['@babel/parser', '@babel/traverse', '@babel/types', 'simple-git'],
      imports: ["import * as parser from '@babel/parser'", "import traverse from '@babel/traverse'", "import simpleGit from 'simple-git'"],
      exports: ['export class AstParser', 'export class EmbeddingService', 'export class AIRadarEngine', 'export class ReasoningEngine'],
    },
    {
      id: 'tier_5_database',
      tier: 5,
      name: 'Database Layer',
      category: 'Database',
      tech: 'Prisma ORM + PostgreSQL 16',
      icon: Database,
      status: 'Synced',
      latency: '12.1ms',
      description: 'Relational data store managed via Prisma ORM schemas, indexing Users, Organizations, Projects, Repositories, and Activity Logs.',
      files: ['server/prisma/schema.prisma', 'server/src/config/db.ts'],
      functions: ['prisma.user.findUnique()', 'prisma.repository.create()', 'prisma.session.create()', 'prisma.activityLog.create()'],
      dependencies: ['@prisma/client', 'prisma', 'pg'],
      imports: ["import { PrismaClient } from '@prisma/client'"],
      exports: ['export const prisma', 'export type User', 'export type Organization', 'export type Repository'],
    },
    {
      id: 'tier_6_redis',
      tier: 6,
      name: 'Redis Cache & Scan Queue',
      category: 'Redis',
      tech: 'Redis Cluster v7 + BullMQ Queue',
      icon: Zap,
      status: 'Optimal',
      latency: '0.8ms',
      description: 'In-memory Redis cache storing vector search queries and BullMQ queue executing asynchronous repository Git cloning jobs.',
      files: ['server/src/intelligence/jobs/scanQueue.ts', 'server/src/intelligence/jobs/scanWorker.ts', 'server/src/config/redis.ts'],
      functions: ['repoScanQueue.add()', 'scanWorker.process()', 'redisClient.get()', 'redisClient.set()', 'redisClient.setex()'],
      dependencies: ['bullmq', 'ioredis'],
      imports: ["import { Queue, Worker } from 'bullmq'", "import Redis from 'ioredis'"],
      exports: ['export const repoScanQueue', 'export const scanWorker', 'export const redisClient'],
    },
  ];

  return (
    <div className="space-y-6 font-sans select-none pb-12">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/10 pb-4">
        <div>
          <h3 className="text-lg font-bold font-mono text-white flex items-center gap-2">
            <Layers className="w-5 h-5 text-cyber-cyan" />
            <span>Interactive 6-Tier Architecture Topology</span>
          </h3>
          <p className="text-xs text-slate-400 font-mono mt-0.5">
            FRONTEND ➔ API ➔ CONTROLLER ➔ SERVICE ➔ DATABASE ➔ REDIS
          </p>
        </div>

        <Badge variant="healthy" size="md">
          <ShieldCheck className="w-3.5 h-3.5 mr-1 inline" /> AST CODE GRAPH SYNCED
        </Badge>
      </div>

      {/* Sequential 6-Tier Flow Diagram */}
      <div className="space-y-4">
        <span className="text-[10px] font-mono text-slate-400 uppercase tracking-widest">
          Interactive Architecture Flow (Click Any Tier Node to Inspect Symbols & Dependencies)
        </span>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {archNodes.map((node) => {
            const Icon = node.icon;
            const isSelected = selectedNode?.id === node.id;

            return (
              <Card
                key={node.id}
                interactive
                glowColor={isSelected ? 'cyan' : 'indigo'}
                onClick={() => {
                  setSelectedNode(node);
                  setInspectorTab('functions');
                }}
                className={`p-5 space-y-3 cursor-pointer transition-all ${
                  isSelected ? 'ring-2 ring-cyber-cyan bg-void-850 shadow-glow-cyan' : ''
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-lg bg-cyber-cyan/20 border border-cyber-cyan/40 text-cyber-cyan font-mono text-xs font-bold flex items-center justify-center">
                      T{node.tier}
                    </div>
                    <span className="text-[10px] font-mono text-slate-400 uppercase">{node.category}</span>
                  </div>

                  <Badge variant="healthy" size="sm">
                    {node.latency}
                  </Badge>
                </div>

                <div>
                  <h4 className="text-base font-bold font-mono text-white flex items-center gap-1.5">
                    <Icon className="w-4 h-4 text-cyber-cyan shrink-0" />
                    <span>{node.name}</span>
                  </h4>
                  <p className="text-xs text-cyber-cyan font-mono mt-1">{node.tech}</p>
                </div>

                <p className="text-xs text-slate-400 font-sans line-clamp-2 leading-relaxed">
                  {node.description}
                </p>

                <div className="pt-2 border-t border-white/10 flex items-center justify-between text-[11px] font-mono text-slate-400">
                  <span>{node.functions.length} AST Functions</span>
                  <span className="text-cyber-cyan flex items-center gap-1">
                    Inspect Symbols <ArrowRight className="w-3 h-3" />
                  </span>
                </div>
              </Card>
            );
          })}
        </div>
      </div>

      {/* Node Detail Inspector Modal / Drawer */}
      {selectedNode && (
        <Card interactive={false} className="p-6 space-y-5 border-cyber-cyan/40 shadow-glow-cyan bg-void-850 relative">
          <button
            onClick={() => setSelectedNode(null)}
            className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>

          {/* Node Header */}
          <div className="space-y-1">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-cyber-cyan text-void-950 flex items-center justify-center font-mono font-bold">
                T{selectedNode.tier}
              </div>
              <div>
                <h3 className="text-lg font-mono font-bold text-white flex items-center gap-2">
                  <span>{selectedNode.name}</span>
                  <Badge variant="healthy" size="sm">{selectedNode.tech}</Badge>
                </h3>
                <p className="text-xs text-slate-400 font-mono">
                  AST SYMBOLS & DEPENDENCY INSPECTOR • TIER {selectedNode.tier} ({selectedNode.category.toUpperCase()})
                </p>
              </div>
            </div>
          </div>

          {/* Tab Switcher: Functions | Dependencies | Imports | Exports */}
          <div className="flex items-center gap-2 border-b border-white/10 pb-2">
            <button
              onClick={() => setInspectorTab('functions')}
              className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold transition-all ${
                inspectorTab === 'functions'
                  ? 'bg-cyber-cyan/20 text-cyber-cyan border border-cyber-cyan/30 shadow-glow-cyan'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Functions ({selectedNode.functions.length})
            </button>

            <button
              onClick={() => setInspectorTab('dependencies')}
              className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold transition-all ${
                inspectorTab === 'dependencies'
                  ? 'bg-cyber-cyan/20 text-cyber-cyan border border-cyber-cyan/30 shadow-glow-cyan'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Dependencies ({selectedNode.dependencies.length})
            </button>

            <button
              onClick={() => setInspectorTab('imports')}
              className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold transition-all ${
                inspectorTab === 'imports'
                  ? 'bg-cyber-cyan/20 text-cyber-cyan border border-cyber-cyan/30 shadow-glow-cyan'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Imports ({selectedNode.imports.length})
            </button>

            <button
              onClick={() => setInspectorTab('exports')}
              className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold transition-all ${
                inspectorTab === 'exports'
                  ? 'bg-cyber-cyan/20 text-cyber-cyan border border-cyber-cyan/30 shadow-glow-cyan'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Exports ({selectedNode.exports.length})
            </button>
          </div>

          {/* Inspector Tab Content */}
          <div className="space-y-3 font-mono text-xs">
            {/* Tab 1: Functions */}
            {inspectorTab === 'functions' && (
              <div className="space-y-2">
                <span className="text-[10px] text-slate-400 uppercase">Extracted Babel AST Function Signatures:</span>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {selectedNode.functions.map((fn, idx) => (
                    <div key={idx} className="p-3 rounded-xl bg-void-900 border border-white/5 text-cyber-cyan flex items-center justify-between">
                      <span className="font-bold">{fn}</span>
                      <Sparkles className="w-3.5 h-3.5 text-cyber-emerald" />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Tab 2: Dependencies */}
            {inspectorTab === 'dependencies' && (
              <div className="space-y-2">
                <span className="text-[10px] text-slate-400 uppercase">Package & Module Dependencies:</span>
                <div className="flex flex-wrap gap-2">
                  {selectedNode.dependencies.map((dep, idx) => (
                    <span key={idx} className="px-3 py-1.5 rounded-xl bg-void-900 border border-white/10 text-slate-200">
                      <Box className="w-3.5 h-3.5 inline mr-1 text-cyber-indigo" />
                      {dep}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Tab 3: Imports */}
            {inspectorTab === 'imports' && (
              <div className="space-y-2">
                <span className="text-[10px] text-slate-400 uppercase">Source File Imports:</span>
                <div className="space-y-1.5">
                  {selectedNode.imports.map((imp, idx) => (
                    <div key={idx} className="p-2.5 rounded-lg bg-void-900 border border-white/5 text-slate-300">
                      <code>{imp}</code>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Tab 4: Exports */}
            {inspectorTab === 'exports' && (
              <div className="space-y-2">
                <span className="text-[10px] text-slate-400 uppercase">Exported Symbols & Classes:</span>
                <div className="space-y-1.5">
                  {selectedNode.exports.map((exp, idx) => (
                    <div key={idx} className="p-2.5 rounded-lg bg-void-900 border border-white/5 text-cyber-emerald">
                      <code>{exp}</code>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </Card>
      )}
    </div>
  );
};
