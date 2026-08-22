import React, { useState } from 'react';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { Check, Layers, Cpu, Server, ArrowRight, ShieldCheck, ChevronDown, ChevronUp, Sparkles } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export const Pricing: React.FC = () => {
  const navigate = useNavigate();
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const stacks = [
    {
      icon: Layers,
      name: 'Client Desktop Shell',
      badge: 'FRONTEND LAYER',
      description: 'Clean desktop shell built with modern React 18, Vite 8, and Framer Motion micro-animations.',
      features: [
        'React 18 Concurrent SPA',
        'Vite 8 Lightning Fast HMR',
        'Tailwind Dark Tokens',
        'Framer Motion Micro-Animations',
        'Lucide Vector Iconography',
      ],
      highlighted: false,
    },
    {
      icon: Server,
      name: 'Backend Engine & DB',
      badge: 'SERVER LAYER',
      description: 'Production Node.js Express server with Prisma ORM, PostgreSQL 16 database, and Socket.IO.',
      features: [
        'Node.js Express MVC Architecture',
        'Prisma ORM with PostgreSQL 16',
        'Passport.js Google & GitHub OAuth',
        'Socket.IO Real-Time Stream',
        'Helmet & Zod Security Audit',
      ],
      highlighted: true,
    },
    {
      icon: Cpu,
      name: 'AI Reasoning Engine',
      badge: 'INTELLIGENCE LAYER',
      description: 'Babel AST code symbol parser, 1,024-dim Cosine vector RAG, and Gemini 3.6 Flash LLM.',
      features: [
        'Babel AST Code Symbol Extractor',
        '1,024-Dim Cosine Vector Search Engine',
        '8 Specialized AI Domain Swarm Agents',
        'Software Digital Twin Impact Simulator',
        'Gemini 3.6 Flash Grounded Inference',
      ],
      highlighted: false,
    },
  ];

  const faqs = [
    {
      q: 'Does DevMind OS send my full codebase to external AI servers?',
      a: 'No. DevMind OS parses AST symbols locally and retrieves only small relevant snippet snippets dynamically using 1,024-dimensional vector embeddings, keeping your codebase secure and context-grounded.',
    },
    {
      q: 'How does the Digital Twin Blast Radius simulator work?',
      a: 'DevMind constructs an in-memory graph of all imports, calls, and exports. When you simulate a change, it performs BFS traversal to calculate all direct and indirect downstream dependents.',
    },
    {
      q: 'Can I connect private or public GitHub repositories?',
      a: 'Yes. DevMind supports public GitHub URLs via Git clone and private repositories via OAuth authentication token intake.',
    },
    {
      q: 'What AI model powers DevMind OS?',
      a: 'DevMind OS uses Google Gemini 3.6 Flash for rapid, grounded inference, alongside custom local AST scoring logic.',
    },
  ];

  return (
    <section id="stack" className="py-20 font-sans border-b border-white/5">
      <div className="max-w-[1600px] mx-auto px-4 sm:px-8 lg:px-12 space-y-20">
        {/* Tech Stack Matrix */}
        <div className="space-y-12">
          <div className="text-center space-y-3">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-void-900 border border-white/10 text-cyber-cyan text-xs font-mono font-semibold">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>FULL-STACK TECH MATRIX</span>
            </div>
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white font-mono">
              System Architecture & Tech Stack
            </h2>
            <p className="text-sm text-slate-300 max-w-xl mx-auto font-sans">
              Engineered for performance, type safety, modularity, and real AST code intelligence.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {stacks.map((stack, idx) => (
              <Card
                key={idx}
                interactive={false}
                className={`p-6 flex flex-col justify-between space-y-6 bg-void-900/80 ${
                  stack.highlighted ? 'border-cyber-cyan/50 shadow-neon-glow' : 'border-white/10'
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono font-bold uppercase text-cyber-cyan bg-void-950 px-2.5 py-1 rounded border border-cyber-cyan/20">
                      {stack.badge}
                    </span>
                    <stack.icon className="w-5 h-5 text-cyber-cyan" />
                  </div>
                  <h3 className="text-xl font-bold text-white font-mono">{stack.name}</h3>
                  <p className="text-xs text-slate-300 leading-relaxed font-sans font-light">{stack.description}</p>

                  <div className="space-y-2 pt-4 border-t border-white/10">
                    {stack.features.map((feat, fIdx) => (
                      <div key={fIdx} className="flex items-center gap-2 text-xs text-slate-200">
                        <Check className="w-4 h-4 text-cyber-cyan shrink-0" />
                        <span>{feat}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <Button
                  variant={stack.highlighted ? 'primary' : 'secondary'}
                  size="sm"
                  onClick={() => navigate('/app/overview')}
                  rightIcon={<ArrowRight className="w-4 h-4" />}
                  className="w-full font-mono text-xs"
                >
                  Explore Workspace
                </Button>
              </Card>
            ))}
          </div>
        </div>

        {/* FAQ Section */}
        <div className="space-y-8 pt-8 border-t border-white/5">
          <div className="text-center space-y-2">
            <div className="text-xs font-mono font-bold text-cyber-cyan uppercase">TECHNICAL FAQ</div>
            <h3 className="text-2xl sm:text-3xl font-bold font-mono text-white">Frequently Asked Questions</h3>
          </div>

          <div className="max-w-4xl mx-auto space-y-3">
            {faqs.map((faq, idx) => (
              <div key={idx} className="rounded-xl bg-void-900/80 border border-white/10 overflow-hidden">
                <button
                  onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                  className="flex items-center justify-between w-full p-4 text-left font-mono text-sm text-white font-bold hover:bg-white/5 transition-colors"
                >
                  <span>{faq.q}</span>
                  {openFaq === idx ? <ChevronUp className="w-4 h-4 text-cyber-cyan" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                </button>
                {openFaq === idx && (
                  <div className="p-4 pt-0 text-xs text-slate-300 font-sans leading-relaxed border-t border-white/5 bg-void-950/50">
                    {faq.a}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Executive Call to Action Banner */}
        <div className="p-8 sm:p-12 rounded-3xl bg-gradient-to-r from-void-900 via-void-950 to-void-900 border border-cyber-cyan/40 text-center space-y-6 shadow-2xl relative overflow-hidden">
          <div className="space-y-2 max-w-2xl mx-auto">
            <h3 className="text-2xl sm:text-4xl font-extrabold font-mono text-white tracking-tight">
              Ready to Inspect Your Codebase?
            </h3>
            <p className="text-xs sm:text-sm text-slate-300 font-sans">
              Connect any GitHub repository and get AST symbol graphs, blast radius change simulations, and grounded AI guidance in under 10 seconds.
            </p>
          </div>

          <div className="flex items-center justify-center gap-4 flex-wrap">
            <Button
              variant="primary"
              size="lg"
              onClick={() => navigate('/app/overview')}
              leftIcon={<Sparkles className="w-4 h-4 text-void-950" />}
              rightIcon={<ArrowRight className="w-4 h-4 text-void-950" />}
              className="bg-cyber-cyan text-void-950 font-mono font-bold text-xs px-8 py-3.5 shadow-neon-glow"
            >
              Launch DevMind Workspace
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
};
