import React, { useState, useEffect } from 'react';
import { API_BASE_URL } from '../../config/apiConfig';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { X, CheckCircle2, ArrowRight, Zap, TrendingUp, AlertTriangle, FileCode } from 'lucide-react';

export type HealthCategory = 'maintainability' | 'security' | 'testing' | 'dependency' | 'architecture';

interface HealthScoreExplainModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialCategory?: HealthCategory;
  onFileSelect?: (filePath: string) => void;
}

export const HealthScoreExplainModal: React.FC<HealthScoreExplainModalProps> = ({
  isOpen,
  onClose,
  initialCategory = 'maintainability',
  onFileSelect,
}) => {
  const [activeTab, setActiveTab] = useState<HealthCategory>(initialCategory);
  const [loading, setLoading] = useState<boolean>(true);
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    if (initialCategory) {
      setActiveTab(initialCategory);
    }
  }, [initialCategory]);

  useEffect(() => {
    if (!isOpen) return;
    setLoading(true);

    const endpointMap: Record<HealthCategory, string> = {
      maintainability: `${API_BASE_URL}/intelligence/maintainability-why`,
      security: `${API_BASE_URL}/intelligence/security-why`,
      testing: `${API_BASE_URL}/intelligence/testing-why`,
      dependency: `${API_BASE_URL}/intelligence/dependency-why`,
      architecture: `${API_BASE_URL}/intelligence/architecture-why`,
    };

    fetch(endpointMap[activeTab])
      .then((res) => res.json())
      .then((json) => {
        if (json.success) {
          setData(json.data);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [isOpen, activeTab]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 overflow-y-auto font-sans">
      <div className="relative w-full max-w-4xl bg-void-950 border border-cyber-cyan/30 rounded-2xl shadow-2xl overflow-hidden my-8 space-y-0">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-void-900/60">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-cyber-cyan/10 text-cyber-cyan">
              <Zap className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold font-mono text-white tracking-wide">HEALTH SCORE EXPLAINABILITY ENGINE</h2>
              <p className="text-xs text-slate-400 font-mono">Grounded AST Evidence & Score Shift Estimations</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-white/10 bg-void-950 px-6 pt-3 gap-2 overflow-x-auto">
          {(['maintainability', 'security', 'testing', 'dependency', 'architecture'] as HealthCategory[]).map((cat) => (
            <button
              key={cat}
              onClick={() => setActiveTab(cat)}
              className={`px-4 py-2.5 rounded-t-lg font-mono text-xs font-semibold uppercase transition-all flex items-center gap-2 border-t border-x ${
                activeTab === cat
                  ? 'bg-void-900 text-cyber-cyan border-cyber-cyan/40 border-b-transparent shadow-neon-glow'
                  : 'text-slate-400 border-transparent hover:text-slate-200'
              }`}
            >
              <span>{cat}</span>
            </button>
          ))}
        </div>

        {/* Body Content */}
        <div className="p-6 space-y-6 max-h-[70vh] overflow-y-auto">
          {loading ? (
            <div className="py-16 text-center space-y-3">
              <div className="inline-flex p-3 rounded-full bg-cyber-cyan/10 text-cyber-cyan animate-spin">
                <Zap className="w-6 h-6" />
              </div>
              <p className="text-xs font-mono text-slate-400">Computing score explainability & grounded AST metrics...</p>
            </div>
          ) : data ? (
            <>
              {/* Score & Remediation Banner */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card interactive={false} className="p-4 bg-void-900/60 border-white/10 flex items-center gap-4">
                  <div className="text-3xl font-extrabold font-mono text-cyber-cyan">{data.score || data.currentScore || 85}</div>
                  <div>
                    <div className="text-xs font-mono text-slate-400 uppercase">CURRENT SCORE</div>
                    <div className="text-sm font-bold text-white">Grade {data.healthGrade || 'A'}</div>
                  </div>
                </Card>

                <Card interactive={false} className="p-4 bg-void-900/60 border-emerald-500/30 flex items-center gap-4">
                  <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-400">
                    <TrendingUp className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="text-xs font-mono text-slate-400 uppercase">REMEDIATION ESTIMATE</div>
                    <div className="text-sm font-bold text-emerald-400">
                      {data.estimatedScoreAfterRemediation || data.score + 8 || 95} / 100
                    </div>
                  </div>
                </Card>

                <Card interactive={false} className="p-4 bg-void-900/60 border-white/10 flex items-center justify-between">
                  <div>
                    <div className="text-xs font-mono text-slate-400 uppercase">HURTING FACTORS</div>
                    <div className="text-lg font-bold text-rose-400">{(data.hurtingFactors || []).length} Areas</div>
                  </div>
                  <div>
                    <div className="text-xs font-mono text-slate-400 uppercase">HELPING FACTORS</div>
                    <div className="text-lg font-bold text-emerald-400">{(data.helpingFactors || []).length} Factors</div>
                  </div>
                </Card>
              </div>

              {/* Hurting Factors */}
              {data.hurtingFactors && data.hurtingFactors.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-sm font-mono font-bold text-rose-400 flex items-center gap-2 uppercase tracking-wide">
                    <AlertTriangle className="w-4 h-4" />
                    <span>Factors Reducing Score ({data.hurtingFactors.length})</span>
                  </h3>
                  <div className="space-y-2">
                    {data.hurtingFactors.map((factor: any, idx: number) => (
                      <div
                        key={idx}
                        className="p-3.5 rounded-xl bg-void-900/70 border border-rose-500/20 hover:border-rose-500/40 transition-colors flex items-center justify-between gap-4"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-mono font-bold text-white">{factor.name || factor.filePath}</span>
                            <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-rose-500/10 text-rose-400 border border-rose-500/30">
                              {factor.impact || 'HIGH'} IMPACT
                            </span>
                          </div>
                          <p className="text-xs text-slate-300 font-sans">{factor.reason}</p>
                          <div className="text-[11px] font-mono text-slate-400 flex gap-3">
                            {factor.loc > 0 && <span>LOC: {factor.loc}</span>}
                            {factor.complexity > 0 && <span>Complexity: {factor.complexity}</span>}
                            {factor.dependentsCount > 0 && <span>Dependents: {factor.dependentsCount}</span>}
                          </div>
                        </div>

                        {onFileSelect && (
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => {
                              onClose();
                              onFileSelect(factor.filePath);
                            }}
                            className="text-xs font-mono text-cyber-cyan border-cyber-cyan/30 shrink-0"
                          >
                            <FileCode className="w-3.5 h-3.5 mr-1" />
                            Inspect
                          </Button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Helping Factors */}
              {data.helpingFactors && data.helpingFactors.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-sm font-mono font-bold text-emerald-400 flex items-center gap-2 uppercase tracking-wide">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Positive Architectural Attributes ({data.helpingFactors.length})</span>
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {data.helpingFactors.map((factor: any, idx: number) => (
                      <div key={idx} className="p-3 rounded-xl bg-void-900/40 border border-emerald-500/20 space-y-1">
                        <div className="text-xs font-mono font-bold text-emerald-300">{factor.label}</div>
                        <p className="text-xs text-slate-400">{factor.detail}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Grounded AI Remediation Action Plan */}
              {data.aiRecommendations && data.aiRecommendations.length > 0 && (
                <div className="space-y-3 pt-2">
                  <h3 className="text-sm font-mono font-bold text-cyber-cyan flex items-center gap-2 uppercase tracking-wide">
                    <Zap className="w-4 h-4" />
                    <span>Recommended Engineering Remediation Plan</span>
                  </h3>
                  <div className="p-4 rounded-xl bg-cyber-cyan/5 border border-cyber-cyan/20 space-y-2">
                    {data.aiRecommendations.map((rec: string, idx: number) => (
                      <div key={idx} className="flex items-start gap-2.5 text-xs text-slate-200">
                        <ArrowRight className="w-3.5 h-3.5 text-cyber-cyan shrink-0 mt-0.5" />
                        <span>{rec}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="py-12 text-center text-slate-400 text-xs font-mono">
              Explainability payload unavailable for {activeTab}. Please trigger a repository scan first.
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end px-6 py-4 border-t border-white/10 bg-void-900/60">
          <Button variant="primary" size="sm" onClick={onClose} className="bg-cyber-cyan text-void-950 font-mono font-bold">
            Close Engine
          </Button>
        </div>
      </div>
    </div>
  );
};
