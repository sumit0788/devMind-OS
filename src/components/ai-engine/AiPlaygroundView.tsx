import React, { useState } from 'react';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { mockSavedPrompts } from '../../data/mockPhase4Data';
import { Terminal, Bookmark, Play, Clock, Sparkles } from 'lucide-react';

export const AiPlaygroundView: React.FC = () => {
  const [activePrompt, setActivePrompt] = useState<string>(mockSavedPrompts[0]);
  const [history, setHistory] = useState<string[]>([
    'How does Auth session validation flow to the active workspace state?',
    'Audit PostgreSQL indexing for users and commits tables.',
  ]);

  const handleRunPrompt = () => {
    if (!history.includes(activePrompt)) {
      setHistory((prev) => [activePrompt, ...prev]);
    }
    alert(`AI Knowledge Engine Executed Query:\n"${activePrompt}"`);
  };

  return (
    <div className="space-y-6 font-sans select-none">
      <div className="border-b border-white/10 pb-4">
        <h3 className="text-lg font-bold font-mono text-white flex items-center gap-2">
          <Terminal className="w-5 h-5 text-cyber-cyan" />
          <span>AI Knowledge Engine Prompt Playground</span>
        </h3>
        <p className="text-xs text-slate-400 font-mono mt-0.5">
          PROMPT STUDIO • SAVED REPOSITORY TEMPLATES • HISTORICAL TELEMETRY
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Main Editor Console (8 cols) */}
        <div className="lg:col-span-8 space-y-4">
          <Card interactive={false} className="p-5 space-y-4 font-mono text-xs border border-white/10">
            <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
              <span className="text-white font-bold flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-cyber-cyan" />
                <span>Prompt Studio Editor</span>
              </span>
              <Badge variant="healthy" size="sm">
                AST Context Bound
              </Badge>
            </div>

            <textarea
              rows={4}
              value={activePrompt}
              onChange={(e) => setActivePrompt(e.target.value)}
              placeholder="Type your repository architectural question..."
              className="w-full bg-void-950 border border-white/10 text-slate-100 placeholder-slate-500 rounded-xl p-4 text-xs font-mono outline-none focus:border-cyber-cyan leading-relaxed"
            />

            <div className="flex items-center justify-between pt-2 border-t border-white/10">
              <span className="text-[10px] text-slate-500">TOKENS: ~420 • MODEL: DEVMIND-KNOWLEDGE-V4</span>
              <Button variant="primary" size="sm" onClick={handleRunPrompt} leftIcon={<Play className="w-3.5 h-3.5 fill-current" />}>
                Execute Query
              </Button>
            </div>
          </Card>
        </div>

        {/* Saved Templates & History (4 cols) */}
        <div className="lg:col-span-4 space-y-4 font-mono text-xs">
          {/* Saved Templates */}
          <Card interactive={false} className="p-4 space-y-3 border border-white/10">
            <div className="flex items-center gap-1.5 text-white font-bold border-b border-white/10 pb-2">
              <Bookmark className="w-3.5 h-3.5 text-cyber-cyan" />
              <span>Saved Repository Templates</span>
            </div>

            <div className="space-y-2">
              {mockSavedPrompts.map((sp) => (
                <button
                  type="button"
                  key={sp}
                  onClick={() => setActivePrompt(sp)}
                  className={`p-2.5 rounded-xl border text-left w-full transition-all text-[11px] ${
                    activePrompt === sp
                      ? 'bg-cyber-cyan/20 border-cyber-cyan text-white shadow-glow-cyan font-bold'
                      : 'bg-void-900 border-white/5 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {sp}
                </button>
              ))}
            </div>
          </Card>

          {/* History */}
          <Card interactive={false} className="p-4 space-y-2 border border-white/10">
            <div className="flex items-center gap-1.5 text-white font-bold border-b border-white/10 pb-2">
              <Clock className="w-3.5 h-3.5 text-cyber-indigo" />
              <span>Execution History</span>
            </div>

            <div className="space-y-1.5 text-slate-400 text-[11px]">
              {history.map((h, idx) => (
                <div
                  key={idx}
                  onClick={() => setActivePrompt(h)}
                  className="p-2 rounded hover:bg-white/5 cursor-pointer text-slate-300 truncate"
                >
                  {h}
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};
