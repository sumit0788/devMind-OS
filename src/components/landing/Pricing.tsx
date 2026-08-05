import React from 'react';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { Check, Sparkles, Layers, Cpu, Server } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export const Pricing: React.FC = () => {
  const navigate = useNavigate();

  const stacks = [
    {
      icon: Layers,
      name: 'Frontend & Desktop Shell',
      badge: 'CLIENT LAYER',
      description: 'Cyber-minimalist desktop shell built with modern React 18, Vite, and Framer Motion.',
      features: [
        'React 18 / 19 Concurrent Mode SPA',
        'Vite 8 Lightning Fast HMR & Bundler',
        'Tailwind CSS Cyber Design Tokens',
        'Framer Motion 60fps Micro-Animations',
        'Lucide React Vector Iconography',
      ],
      cta: 'Explore UI Architecture',
      highlighted: false,
    },
    {
      icon: Server,
      name: 'Backend Engine & MVC',
      badge: 'SERVER LAYER',
      description: 'Production Node.js Express server with Prisma ORM, Redis caching, and BullMQ queues.',
      features: [
        'Node.js & Express MVC Architecture',
        'Prisma ORM with PostgreSQL 16 Schema',
        'Redis Cache & BullMQ Scan Queue',
        'Passport.js Google & GitHub OAuth',
        'Helmet, Rate-Limiting & Zod Security',
      ],
      cta: 'Launch OS Workspace',
      highlighted: true,
    },
    {
      icon: Cpu,
      name: 'AI Reasoning & Intelligence',
      badge: 'AI LAYER',
      description: 'Babel AST code symbol parser, Cosine vector RAG search, and multi-agent AI swarms.',
      features: [
        'Babel AST Code Symbol Extractor',
        '1,024-Dim Cosine Vector Search Engine',
        '8 Specialized AI Domain Swarm Agents',
        'Socket.IO Real-Time Telemetry Stream',
        'Software Digital Twin Change Simulator',
      ],
      cta: 'Run AI Diagnostics',
      highlighted: false,
    },
  ];

  return (
    <section id="stack" className="py-16 max-w-7xl mx-auto px-4 space-y-12">
      <div className="text-center space-y-4">
        <span className="text-xs font-mono text-cyber-cyan uppercase tracking-widest">
          Technical Architecture Showcase
        </span>
        <h2 className="text-3xl font-bold tracking-tight text-white font-mono">
          System Architecture & Tech Stack
        </h2>
        <p className="text-sm text-slate-400 max-w-xl mx-auto font-sans">
          Engineered from the ground up for performance, type safety, modularity, and real AI code intelligence.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {stacks.map((stack, idx) => (
          <Card
            key={idx}
            glowColor={stack.highlighted ? 'cyan' : 'indigo'}
            className={`p-6 flex flex-col justify-between space-y-6 ${
              stack.highlighted ? 'border-cyber-cyan/50 bg-void-850/90 shadow-glow-cyan' : ''
            }`}
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono font-bold uppercase text-cyber-cyan bg-cyber-cyan/10 px-2.5 py-1 rounded-full border border-cyber-cyan/20">
                  {stack.badge}
                </span>
                <stack.icon className="w-5 h-5 text-cyber-cyan" />
              </div>
              <h3 className="text-xl font-bold text-white font-mono">{stack.name}</h3>
              <p className="text-xs text-slate-400 leading-relaxed font-sans">{stack.description}</p>

              <div className="space-y-2 pt-4 border-t border-white/10">
                {stack.features.map((feat, fIdx) => (
                  <div key={fIdx} className="flex items-center gap-2 text-xs text-slate-300">
                    <Check className="w-4 h-4 text-cyber-cyan shrink-0" />
                    <span>{feat}</span>
                  </div>
                ))}
              </div>
            </div>

            <Button
              variant={stack.highlighted ? 'primary' : 'secondary'}
              size="md"
              className="w-full"
              onClick={() => navigate('/app/overview')}
              rightIcon={<Sparkles className="w-4 h-4" />}
            >
              {stack.cta}
            </Button>
          </Card>
        ))}
      </div>
    </section>
  );
};
