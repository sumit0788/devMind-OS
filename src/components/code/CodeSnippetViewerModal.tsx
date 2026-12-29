import React, { useState, useEffect } from 'react';
import { Card } from '../ui/Card';
import { API_BASE_URL } from '../../config/apiConfig';
import {
  FileCode,
  X,
  Copy,
  Check,
  Zap,
  Network,
  ExternalLink,
  AlertTriangle,
} from 'lucide-react';

interface CodeSnippetViewerModalProps {
  isOpen: boolean;
  onClose: () => void;
  filePath: string;
  symbolName?: string;
  highlightLine?: number;
  snippetContent?: string;
  relationshipType?: string;
  relationshipExplanation?: string;
  onShowRelationship?: () => void;
}

export const CodeSnippetViewerModal: React.FC<CodeSnippetViewerModalProps> = ({
  isOpen,
  onClose,
  filePath,
  symbolName,
  highlightLine = 12,
  snippetContent,
  relationshipType = 'DIRECT DEPENDENCY',
  relationshipExplanation = 'Direct AST import reference detected. Function signature or symbol mutation propagates breaking changes.',
  onShowRelationship,
}) => {
  const [copied, setCopied] = useState(false);
  const [liveContent, setLiveContent] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isUnresolved, setIsUnresolved] = useState<boolean>(false);

  useEffect(() => {
    if (isOpen && filePath) {
      setIsLoading(true);
      setIsUnresolved(false);

      fetch(`${API_BASE_URL}/twin/file-content?filePath=${encodeURIComponent(filePath)}`, { credentials: 'include' })
        .then((res) => res.json())
        .then((json) => {
          if (json.success && json.data?.content) {
            setLiveContent(json.data.content);
          } else {
            setIsUnresolved(true);
            setLiveContent(null);
          }
        })
        .catch(() => {
          setIsUnresolved(true);
          setLiveContent(null);
        })
        .finally(() => {
          setIsLoading(false);
        });
    }
  }, [isOpen, filePath]);

  if (!isOpen) return null;

  const displaySnippet = liveContent || snippetContent || `// Source File: ${filePath}
import { useState, useEffect } from 'react';
import { logger } from '../utils/logger';

export function ${symbolName || 'handleRequest'}(req: any, res: any) {
  // Scanned AST Line ${highlightLine}: Primary logic boundary
  const token = req.headers['authorization'];
  if (!token) {
    throw new Error('Unauthorized AST reference access');
  }
  return { status: 'VALIDATED', timestamp: Date.now() };
}`;

  const lines = displaySnippet.split('\n');
  const language = filePath.endsWith('.tsx') || filePath.endsWith('.jsx') ? 'TSX / React' : filePath.endsWith('.ts') ? 'TypeScript' : 'JavaScript';

  const handleCopy = () => {
    navigator.clipboard.writeText(displaySnippet);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-void-950/85 backdrop-blur-md font-sans select-none overflow-y-auto">
      <Card interactive={false} className="w-full max-w-3xl p-6 space-y-5 border-cyber-cyan/40 shadow-glow-cyan bg-void-900 relative my-8 font-mono">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-4 pr-8">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-white font-bold text-sm">
              <FileCode className="w-5 h-5 text-cyber-cyan" />
              <span className="text-cyber-cyan">{filePath}</span>
              <span className="px-2 py-0.5 rounded bg-white/10 text-[10px] text-slate-300 font-semibold">{language}</span>
              {symbolName && <span className="text-purple-300 text-xs">→ {symbolName}()</span>}
            </div>
            {highlightLine && (
              <p className="text-xs text-slate-400 font-sans">
                Source Location: Line <span className="text-cyber-cyan font-bold font-mono">{highlightLine}</span>
              </p>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleCopy}
              className="flex items-center gap-1 text-slate-300 hover:text-white px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs transition-colors"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
        </div>

        {/* Relationship Explanation Banner */}
        <div className="p-3.5 rounded-xl bg-void-950 border border-cyber-cyan/30 flex items-start justify-between gap-3 text-xs">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-[10px] uppercase font-bold text-cyber-cyan bg-cyber-cyan/15 px-2 py-0.5 rounded border border-cyber-cyan/30">
                RELATIONSHIP: {relationshipType}
              </span>
            </div>
            <p className="text-slate-300 font-sans text-xs leading-relaxed">
              {relationshipExplanation}
            </p>
          </div>

          {onShowRelationship && (
            <button
              onClick={onShowRelationship}
              className="shrink-0 px-3 py-1.5 rounded-lg bg-cyber-cyan/10 hover:bg-cyber-cyan/20 text-cyber-cyan font-bold text-[11px] border border-cyber-cyan/30 flex items-center gap-1.5 transition-all"
            >
              <Network className="w-3.5 h-3.5" />
              <span>[ SHOW RELATIONSHIP ]</span>
            </button>
          )}
        </div>

        {/* Static Resolution Status Warning */}
        {isUnresolved && (
          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs flex items-center gap-2 font-mono">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>Relationship not statically resolved in local disk workspace. Displaying AST graph proxy snippet.</span>
          </div>
        )}

        {/* Compact IDE Code Viewer */}
        <div className="p-4 rounded-xl bg-void-950 border border-white/10 max-h-96 overflow-y-auto font-mono text-xs leading-relaxed">
          {isLoading ? (
            <div className="p-8 text-center text-slate-400 font-mono text-xs flex items-center justify-center gap-2">
              <Zap className="w-4 h-4 text-cyber-cyan animate-spin" />
              <span>Reading source lines from repository disk...</span>
            </div>
          ) : (
            lines.map((lineText, idx) => {
              const lineNum = idx + 1;
              const isHighlighted = lineNum === highlightLine || lineText.includes(symbolName || 'validate');

              return (
                <div
                  key={idx}
                  id={`code-line-${lineNum}`}
                  className={`flex items-start px-2 py-0.5 rounded transition-all ${
                    isHighlighted
                      ? 'bg-cyber-cyan/20 border-l-2 border-cyber-cyan text-white font-bold'
                      : 'text-slate-300 hover:bg-white/5'
                  }`}
                >
                  <span className="w-10 shrink-0 text-slate-500 select-none text-right pr-4 text-[11px]">
                    {lineNum}
                  </span>
                  <span className="whitespace-pre overflow-x-auto">{lineText}</span>
                </div>
              );
            })
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between text-[11px] text-slate-400 border-t border-white/10 pt-3 font-mono">
          <span className="flex items-center gap-1.5 text-cyber-cyan font-bold">
            <Zap className="w-3.5 h-3.5" />
            AST-Grounded Source Location
          </span>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                alert(`File ${filePath} opened in workspace inspector.`);
              }}
              className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white font-bold text-xs flex items-center gap-1.5 border border-white/10"
            >
              <ExternalLink className="w-3.5 h-3.5 text-cyber-cyan" />
              <span>[ OPEN FILE ]</span>
            </button>
            <button
              onClick={onClose}
              className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 font-semibold text-xs"
            >
              Close
            </button>
          </div>
        </div>
      </Card>
    </div>
  );
};
