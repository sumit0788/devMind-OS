import React, { useState } from 'react';
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { mockReasoningSteps } from '../../data/mockPhase4Data';
import { Pin, Send, ShieldCheck, Sparkles, FileCode } from 'lucide-react';

export const AiAssistantView: React.FC = () => {
  const [messages, setMessages] = useState<
    { sender: 'user' | 'assistant'; text: string; confidence?: number; citations?: string[] }[]
  >([
    {
      sender: 'user',
      text: 'How does Auth session validation flow to the active workspace state?',
    },
    {
      sender: 'assistant',
      text: `Based on AST analysis of \`src/App.tsx\` and \`src/context/AuthContext.tsx\`:

1. \`AuthProvider\` initializes \`currentUser\` and active \`workspaces\` list.
2. \`Header.tsx\` binds to \`useAuth()\` hook to trigger workspace switching.
3. State transitions update \`currentWorkspace\` without full page reload.`,
      confidence: 99.4,
      citations: ['src/App.tsx#L12-L24', 'src/context/AuthContext.tsx#L40-L75', 'src/components/layout/Header.tsx#L18-L32'],
    },
  ]);

  const [inputQuery, setInputQuery] = useState('');

  const suggestedQuestions = [
    'How does Auth session validation flow to active workspace state?',
    'Analyze potential security risks in the project dependency tree.',
    'Explain the microservice architecture between Gateway and DB.',
  ];

  const handleSend = (textToSend?: string) => {
    const query = textToSend || inputQuery;
    if (!query.trim()) return;

    setMessages((prev) => [
      ...prev,
      { sender: 'user', text: query },
      {
        sender: 'assistant',
        text: `Synthesized AI Analysis for "${query}":\n\nVerified cross-module call graph in AST index. Zero architectural bottlenecks detected in main event loop.`,
        confidence: 99.6,
        citations: ['src/data/mockData.ts#L10-L45', 'src/components/layout/DockSidebar.tsx#L20-L80'],
      },
    ]);

    setInputQuery('');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 font-sans select-none">
      {/* Left Chat & Reasoning View (8 cols) */}
      <div className="lg:col-span-8 space-y-4">
        <Card interactive={false} className="p-4 space-y-4 border border-white/10 min-h-[460px] flex flex-col justify-between">
          {/* Chat Messages Stream */}
          <div className="space-y-4 max-h-[380px] overflow-y-auto pr-1">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`p-4 rounded-2xl max-w-xl text-xs ${
                  m.sender === 'user'
                    ? 'ml-auto bg-cyber-cyan/20 border border-cyber-cyan/30 text-white font-mono'
                    : 'bg-void-900 border border-white/10 text-slate-200 space-y-3'
                }`}
              >
                <div className="flex items-center justify-between font-mono text-[10px] text-slate-400 border-b border-white/5 pb-1 mb-2">
                  <span className="flex items-center gap-1 font-bold text-white">
                    {m.sender === 'user' ? 'Architect' : 'DevMind AI Engine'}
                  </span>
                  {m.confidence && (
                    <Badge variant="healthy" size="sm">
                      <ShieldCheck className="w-3 h-3 mr-1 inline" /> {m.confidence}% Verified
                    </Badge>
                  )}
                </div>

                <div className="whitespace-pre-line leading-relaxed font-sans">{m.text}</div>

                {/* Code Citations */}
                {m.citations && (
                  <div className="pt-2 border-t border-white/10 space-y-1 font-mono text-[10px]">
                    <span className="text-slate-400 uppercase font-bold flex items-center gap-1">
                      <FileCode className="w-3 h-3 text-cyber-cyan" />
                      <span>Code Citations</span>
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {m.citations.map((c) => (
                        <span key={c} className="px-2 py-0.5 rounded bg-void-950 text-cyber-cyan border border-white/10">
                          {c}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Input Box */}
          <div className="pt-3 border-t border-white/10 flex items-center gap-2">
            <input
              type="text"
              value={inputQuery}
              onChange={(e) => setInputQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSend()}
              placeholder="Ask DevMind AI about architecture, security, or data flows..."
              className="w-full bg-void-900 border border-white/10 text-slate-100 placeholder-slate-500 rounded-xl text-xs px-4 py-2.5 outline-none focus:border-cyber-cyan font-mono"
            />
            <Button variant="primary" size="sm" onClick={() => handleSend()} leftIcon={<Send className="w-3.5 h-3.5" />}>
              Analyze
            </Button>
          </div>
        </Card>

        {/* Suggested Questions */}
        <div className="space-y-2">
          <span className="text-[10px] font-mono text-slate-400 uppercase tracking-wider">Suggested Questions</span>
          <div className="flex flex-wrap gap-2">
            {suggestedQuestions.map((sq) => (
              <button
                type="button"
                key={sq}
                onClick={() => handleSend(sq)}
                className="text-xs font-mono px-3 py-1.5 rounded-xl bg-void-900 border border-white/10 text-slate-300 hover:text-white hover:border-cyber-cyan transition-all text-left"
              >
                {sq}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Right Reasoning Timeline & Pinned Chats (4 cols) */}
      <div className="lg:col-span-4 space-y-4">
        {/* Reasoning Timeline */}
        <Card interactive={false} className="p-4 space-y-3 font-mono text-xs border border-white/10">
          <div className="flex items-center justify-between border-b border-white/10 pb-2">
            <h4 className="font-bold text-white flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-cyber-cyan" />
              <span>Reasoning Timeline</span>
            </h4>
            <span className="text-[10px] text-slate-500">EXPLAINABLE AST</span>
          </div>

          <div className="space-y-3">
            {mockReasoningSteps.map((rs) => (
              <div key={rs.step} className="p-3 rounded-xl bg-void-900 border border-white/5 space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold text-cyber-cyan">Step {rs.step}: {rs.title}</span>
                  <span className="text-cyber-emerald text-[10px]">{rs.confidence}%</span>
                </div>
                <p className="text-[11px] font-sans text-slate-300 leading-snug">{rs.detail}</p>
                {rs.fileRef && <div className="text-[10px] text-slate-400 font-mono">Ref: {rs.fileRef}</div>}
              </div>
            ))}
          </div>
        </Card>

        {/* Pinned Conversations */}
        <Card interactive={false} className="p-4 space-y-2 font-mono text-xs border border-white/10">
          <div className="flex items-center gap-1.5 text-white font-bold border-b border-white/10 pb-2">
            <Pin className="w-3.5 h-3.5 text-cyber-indigo" />
            <span>Pinned Threads</span>
          </div>
          <div className="space-y-1 text-slate-400 text-[11px]">
            <div className="p-2 rounded hover:bg-white/5 cursor-pointer text-slate-200">
              Redis Cluster Migration Audit
            </div>
            <div className="p-2 rounded hover:bg-white/5 cursor-pointer text-slate-200">
              PostgreSQL Indexing Optimization Strategy
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
};
