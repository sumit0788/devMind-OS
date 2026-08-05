import React from 'react';
import { Cpu, ShieldCheck, Code, Database } from 'lucide-react';
import { Link } from 'react-router-dom';

export const Footer: React.FC = () => {
  return (
    <footer className="border-t border-white/10 bg-void-950/90 py-12 px-4 select-none font-sans text-slate-400">
      <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-4 gap-8">
        {/* Col 1: Brand */}
        <div className="space-y-3 md:col-span-1">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-cyber-cyan text-void-950 font-bold">
              <Cpu className="h-4 w-4" />
            </div>
            <span className="text-base font-bold font-mono text-white">DevMind OS</span>
          </div>
          <p className="text-xs leading-relaxed text-slate-400">
            An autonomous AI Developer Operating System engineered for software engineers, AST code intelligence, and multi-agent swarms.
          </p>
        </div>

        {/* Col 2: Core Engineering Capabilities */}
        <div className="space-y-3">
          <h4 className="text-xs font-mono font-bold uppercase text-white tracking-wider">AI Capabilities</h4>
          <ul className="space-y-2 text-xs">
            <li className="flex items-center gap-1.5"><Code className="w-3.5 h-3.5 text-cyber-cyan" /> AST Code Symbol Extractor</li>
            <li className="flex items-center gap-1.5"><Database className="w-3.5 h-3.5 text-cyber-emerald" /> Cosine Vector RAG Search</li>
            <li className="flex items-center gap-1.5"><Cpu className="w-3.5 h-3.5 text-cyber-indigo" /> Multi-Agent Swarm Studio</li>
            <li className="flex items-center gap-1.5"><ShieldCheck className="w-3.5 h-3.5 text-cyber-rose" /> Software Digital Twin</li>
          </ul>
        </div>

        {/* Col 3: Tech Stack Highlights */}
        <div className="space-y-3">
          <h4 className="text-xs font-mono font-bold uppercase text-white tracking-wider">Tech Stack</h4>
          <ul className="space-y-2 text-xs">
            <li>React 18 & Vite 8 SPA</li>
            <li>Node.js & Express MVC</li>
            <li>Prisma ORM & PostgreSQL</li>
            <li>Redis & BullMQ Queues</li>
          </ul>
        </div>

        {/* Col 4: Quick Navigation */}
        <div className="space-y-3">
          <h4 className="text-xs font-mono font-bold uppercase text-white tracking-wider">Workspace</h4>
          <div className="flex flex-col space-y-2 text-xs">
            <Link to="/app/overview" className="hover:text-cyber-cyan transition-colors">Boot Dashboard</Link>
            <Link to="/login" className="hover:text-cyber-cyan transition-colors">Sign In (OAuth / Guest)</Link>
            <Link to="/app/code" className="hover:text-cyber-cyan transition-colors">Code Intelligence Suite</Link>
            <Link to="/app/ai" className="hover:text-cyber-cyan transition-colors">AI Knowledge Center</Link>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto pt-8 mt-8 border-t border-white/5 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 font-mono">
        <p>© 2026 DevMind OS • Placement & Resume Portfolio Showcase Project</p>
        <p>Built with React 18, Express, Prisma, Redis, & Socket.IO</p>
      </div>
    </footer>
  );
};
