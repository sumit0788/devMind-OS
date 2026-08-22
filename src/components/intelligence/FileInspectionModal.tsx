import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  FileCode,
  Network,
  Activity,
  Sparkles,
  Zap,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export interface FileInspectionData {
  file: string;
  path: string;
  risk: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  loc: number;
  complexity: number;
  dependenciesCount: number;
  dependentsCount: number;
  responsibilities: string[];
  whyItMatters: string;
  dependencies: string[];
  dependents: string[];
  functions: string[];
}

interface FileInspectionModalProps {
  filePath: string | null;
  isOpen: boolean;
  onClose: () => void;
}

export const FileInspectionModal: React.FC<FileInspectionModalProps> = ({
  filePath,
  isOpen,
  onClose,
}) => {
  const navigate = useNavigate();
  const [data, setData] = useState<FileInspectionData | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (filePath && isOpen) {
      setIsLoading(true);
      fetch(`http://localhost:4000/api/v1/intelligence/file-inspection?filePath=${encodeURIComponent(filePath)}`)
        .then((res) => res.json())
        .then((json) => {
          if (json.success && json.data) {
            setData(json.data);
          }
        })
        .catch(() => {})
        .finally(() => setIsLoading(false));
    }
  }, [filePath, isOpen]);

  if (!isOpen || !filePath) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-void-950/80 backdrop-blur-md font-sans">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          className="relative w-full max-w-2xl bg-void-900 border border-cyber-cyan/40 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6 overflow-hidden max-h-[90vh] flex flex-col"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-white/10 pb-4 shrink-0 font-mono">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-2xl bg-cyber-cyan/10 border border-cyber-cyan/30 text-cyber-cyan">
                <FileCode className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs text-cyber-cyan font-bold uppercase tracking-wider">
                  FILE INSPECTION EVIDENCE
                </div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <span>{data?.file || filePath}</span>
                </h3>
              </div>
            </div>

            <button
              onClick={onClose}
              className="p-2 rounded-xl bg-void-950 border border-white/10 text-slate-400 hover:text-white transition-all"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {isLoading ? (
            <div className="py-12 text-center text-xs font-mono text-cyber-cyan animate-pulse">
              ANALYZING REPOSITORY AST EVIDENCE...
            </div>
          ) : data ? (
            <div className="overflow-y-auto space-y-6 pr-2 flex-1 font-mono text-xs custom-scrollbar">
              {/* Telemetry Bar */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-3 rounded-xl bg-void-950 border border-white/10">
                  <div className="text-[10px] text-slate-400 uppercase">Risk Level</div>
                  <div
                    className={`font-bold uppercase text-xs ${
                      data.risk === 'HIGH' || data.risk === 'CRITICAL'
                        ? 'text-rose-400'
                        : data.risk === 'MEDIUM'
                        ? 'text-amber-300'
                        : 'text-emerald-400'
                    }`}
                  >
                    {data.risk} RISK
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-void-950 border border-white/10">
                  <div className="text-[10px] text-slate-400 uppercase">Lines of Code</div>
                  <div className="font-bold text-white text-xs">{data.loc.toLocaleString()} LOC</div>
                </div>

                <div className="p-3 rounded-xl bg-void-950 border border-white/10">
                  <div className="text-[10px] text-slate-400 uppercase">Complexity</div>
                  <div className="font-bold text-purple-300 text-xs">{data.complexity}</div>
                </div>

                <div className="p-3 rounded-xl bg-void-950 border border-white/10">
                  <div className="text-[10px] text-slate-400 uppercase">Dependents</div>
                  <div className="font-bold text-cyber-cyan text-xs">{data.dependentsCount} callers</div>
                </div>
              </div>

              {/* WHY IT MATTERS */}
              <div className="p-4 rounded-2xl bg-void-950 border border-cyber-cyan/30 space-y-2">
                <div className="text-xs font-bold text-cyber-cyan uppercase tracking-wider flex items-center gap-1.5">
                  <Zap className="w-4 h-4 text-cyber-cyan" />
                  <span>WHY IT MATTERS</span>
                </div>
                <p className="text-xs text-slate-200 font-sans leading-relaxed">{data.whyItMatters}</p>
              </div>

              {/* Responsibilities */}
              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                  DETECTED RESPONSIBILITIES
                </div>
                <div className="flex flex-wrap gap-2">
                  {data.responsibilities.map((resp, idx) => (
                    <span
                      key={idx}
                      className="px-3 py-1 rounded-xl bg-void-950 border border-white/10 text-slate-300 text-[11px]"
                    >
                      • {resp}
                    </span>
                  ))}
                </div>
              </div>

              {/* Functions List */}
              {data.functions.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-bold text-purple-300 uppercase tracking-wider">
                    DECLARED AST FUNCTIONS ({data.functions.length})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {data.functions.slice(0, 8).map((fn, idx) => (
                      <span
                        key={idx}
                        className="px-2.5 py-1 rounded-lg bg-purple-500/10 border border-purple-500/20 text-purple-300 text-[10px]"
                      >
                        {fn}()
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : null}

          {/* Action Buttons Footer */}
          <div className="border-t border-white/10 pt-4 grid grid-cols-2 sm:grid-cols-3 gap-2 shrink-0 font-mono text-xs">
            <button
              type="button"
              onClick={() => {
                onClose();
                navigate('/app/architecture');
              }}
              className="px-3 py-2.5 rounded-xl bg-void-950 border border-white/20 text-slate-200 hover:border-cyber-cyan text-[11px] font-bold transition-all flex items-center justify-center gap-1.5"
            >
              <Network className="w-3.5 h-3.5 text-cyber-cyan" />
              <span>View Dependencies</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                navigate('/app/architecture');
              }}
              className="px-3 py-2.5 rounded-xl bg-void-950 border border-white/20 text-slate-200 hover:border-purple-400 text-[11px] font-bold transition-all flex items-center justify-center gap-1.5"
            >
              <Activity className="w-3.5 h-3.5 text-purple-400" />
              <span>Trace Impact</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                navigate('/app/ai-chat');
              }}
              className="col-span-2 sm:col-span-1 px-3 py-2.5 rounded-xl bg-gradient-to-r from-cyber-cyan to-blue-600 text-void-950 font-bold text-[11px] shadow-glow-cyan transition-all flex items-center justify-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Explain with AI</span>
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
