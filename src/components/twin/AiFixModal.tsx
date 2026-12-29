import React, { useState } from 'react';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import { API_BASE_URL } from '../../config/apiConfig';
import {
  Sparkles,
  X,
  CheckCircle2,
  GitBranch,
  Code2,
  RefreshCw,
  ShieldCheck,
  ArrowRight,
  Copy,
  Check,
  Download,
  AlertTriangle,
} from 'lucide-react';

interface AiFixModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetPath: string;
  patchDescription?: string;
  originalCode?: string;
  fixedCode?: string;
  patchDiff?: string;
  patchAvailable?: boolean;
  patchUnavailableMessage?: string;
  originalRiskScore?: number;
  patchedRiskScore?: number;
}

export const AiFixModal: React.FC<AiFixModalProps> = ({
  isOpen,
  onClose,
  targetPath,
  patchDescription = 'Decouple module dependencies and introduce defensive input validation.',
  fixedCode = '// fixed code',
  patchDiff,
  patchAvailable = true,
  patchUnavailableMessage = 'Patch generation unavailable for this change.',
  originalRiskScore = 82,
  patchedRiskScore = 18,
}) => {
  const [isApplying, setIsApplying] = useState(false);
  const [copied, setCopied] = useState(false);
  const [applyResult, setApplyResult] = useState<{ branchName: string; message: string } | null>(null);

  if (!isOpen) return null;

  const defaultPatch = `--- a/${targetPath.replace(/\\/g, '/')}
+++ b/${targetPath.replace(/\\/g, '/')}
@@ -14,3 +14,3 @@
 export function validateUser(req: Request, res: Response) {
-  const user = req.body;
+  const user = req.body || {};
   return user;`;

  const activePatch = patchDiff || defaultPatch;

  const handleCopyPatch = () => {
    navigator.clipboard.writeText(activePatch);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadPatch = () => {
    const element = document.createElement('a');
    const file = new Blob([activePatch], { type: 'text/plain' });
    element.href = URL.createObjectURL(file);
    element.download = `${targetPath.replace(/[/\\?%*:|"<>]/g, '_')}.patch`;
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
  };

  const handleApplyFix = async () => {
    setIsApplying(true);
    try {
      const res = await fetch(`${API_BASE_URL}/twin/apply-fix`, {
        credentials: 'include',
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetPath,
          fixedCode,
          patchDescription,
        }),
      });

      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          setApplyResult({
            branchName: json.data.branchName,
            message: json.message || `Patch applied to branch ${json.data.branchName}`,
          });
        }
      }
    } catch (err) {
      console.error('Apply fix error:', err);
    } finally {
      setIsApplying(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-void-950/85 backdrop-blur-md font-sans select-none overflow-y-auto">
      <Card interactive={false} className="w-full max-w-2xl p-6 space-y-5 border-cyber-cyan/40 shadow-glow-cyan bg-void-900 relative my-8 font-mono">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-cyber-cyan" />
            <h2 className="text-xl font-mono font-extrabold text-white">AI Generated Refactoring Patch</h2>
            <Badge variant="healthy" size="sm">Isolated Git Branch</Badge>
          </div>
          <p className="text-xs text-slate-400 font-mono">
            Target File: <code className="text-cyber-cyan">{targetPath}</code>
          </p>
        </div>

        {/* Before / After Risk Score Comparison Banner */}
        <div className="p-4 rounded-xl bg-void-950 border border-white/15 flex items-center justify-between font-mono text-xs">
          <div className="space-y-1">
            <span className="text-[10px] text-slate-400 font-bold block uppercase">PRE-PATCH RISK SCORE</span>
            <div className="text-base font-extrabold text-rose-400">{originalRiskScore} / 100</div>
          </div>

          <div className="flex items-center gap-2 text-cyber-cyan font-bold">
            <ArrowRight className="w-5 h-5 text-cyber-cyan" />
            <span className="px-2.5 py-1 rounded bg-cyber-cyan/15 border border-cyber-cyan/30 text-[11px]">
              DELTA: -{Math.max(0, originalRiskScore - patchedRiskScore)} PTS
            </span>
          </div>

          <div className="space-y-1 text-right">
            <span className="text-[10px] text-slate-400 font-bold block uppercase">POST-PATCH RISK SCORE</span>
            <div className="text-base font-extrabold text-emerald-400 flex items-center justify-end gap-1">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>{patchedRiskScore} / 100</span>
            </div>
          </div>
        </div>

        {/* Patch Explanation */}
        <div className="p-3.5 rounded-xl bg-void-950 border border-cyber-cyan/30 text-xs text-slate-200 font-sans">
          <p className="leading-relaxed">{patchDescription}</p>
        </div>

        {/* Unified Patch Diff Display or Honest Unavailable Fallback */}
        {patchAvailable ? (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono text-white font-bold uppercase tracking-wider flex items-center gap-2">
                <Code2 className="w-4 h-4 text-cyber-cyan" />
                <span>Unified Git Diff Patch</span>
              </span>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleCopyPatch}
                  className="px-2.5 py-1 rounded bg-white/5 hover:bg-white/10 text-slate-300 text-[10px] font-bold transition-all flex items-center gap-1 border border-white/10"
                >
                  {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  <span>{copied ? 'COPIED' : 'COPY PATCH'}</span>
                </button>
                <button
                  onClick={handleDownloadPatch}
                  className="px-2.5 py-1 rounded bg-cyber-cyan/10 hover:bg-cyber-cyan/20 text-cyber-cyan text-[10px] font-bold transition-all flex items-center gap-1 border border-cyber-cyan/30"
                >
                  <Download className="w-3 h-3" />
                  <span>DOWNLOAD .PATCH</span>
                </button>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-void-950 border border-white/10 font-mono text-xs overflow-x-auto max-h-64 space-y-1 text-slate-300">
              {activePatch.split('\n').map((line, idx) => (
                <div
                  key={idx}
                  className={
                    line.startsWith('---') || line.startsWith('+++')
                      ? 'text-cyber-cyan font-bold bg-cyber-cyan/10 px-1 py-0.5 rounded'
                      : line.startsWith('@@')
                      ? 'text-purple-400 font-bold bg-purple-500/10 px-1 py-0.5 rounded'
                      : line.startsWith('+')
                      ? 'text-emerald-400 bg-emerald-500/10 px-1 py-0.5 rounded'
                      : line.startsWith('-')
                      ? 'text-red-400 bg-red-500/10 px-1 py-0.5 rounded'
                      : 'text-slate-400'
                  }
                >
                  {line}
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400 font-mono text-xs flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <div>
              <span className="font-bold block">Patch Unavailable</span>
              <span className="text-slate-300 font-sans">{patchUnavailableMessage}</span>
            </div>
          </div>
        )}

        {/* Apply Result Message */}
        {applyResult && (
          <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-400 space-y-1 font-mono">
            <div className="flex items-center gap-2 font-bold">
              <CheckCircle2 className="w-4 h-4" />
              <span>Patch Successfully Applied!</span>
            </div>
            <p className="text-slate-300 font-sans">{applyResult.message}</p>
            <div className="text-[11px] font-mono text-cyber-cyan">
              Git Branch: <code className="text-white bg-white/10 px-1.5 py-0.5 rounded">{applyResult.branchName}</code> (Main branch was untouched)
            </div>
          </div>
        )}

        {/* Action Controls */}
        <div className="flex items-center justify-between border-t border-white/10 pt-4">
          <Button variant="secondary" size="md" onClick={onClose} className="font-mono text-xs">
            {applyResult ? 'Close' : 'Reject Patch'}
          </Button>
          {!applyResult && patchAvailable && (
            <Button
              variant="primary"
              size="md"
              onClick={handleApplyFix}
              disabled={isApplying}
              className="font-mono text-xs shadow-glow-cyan"
              leftIcon={isApplying ? <RefreshCw className="w-4 h-4 animate-spin" /> : <GitBranch className="w-4 h-4" />}
            >
              {isApplying ? 'Creating Isolated Branch & Applying...' : 'Apply Fix to Isolated Branch'}
            </Button>
          )}
        </div>
      </Card>
    </div>
  );
};
