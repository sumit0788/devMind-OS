import React from 'react';
import { useRepositoryContext } from '../context/RepositoryContext';
import { useNavigate } from 'react-router-dom';
import {
  History,
  Calendar,
  Trash2,
  ArrowRight,
  Search,
} from 'lucide-react';
import { Badge } from '../components/ui/Badge';
import { motion } from 'framer-motion';

export const HistoryPage: React.FC = () => {
  const { history, isLoadingHistory, selectRepoFromHistory, deleteHistoryItem, currentRepo } = useRepositoryContext();
  const [searchTerm, setSearchTerm] = React.useState('');
  const navigate = useNavigate();

  const handleSelect = async (id: string) => {
    await selectRepoFromHistory(id);
    navigate('/app/overview');
  };

  const filteredHistory = history.filter(
    (item) =>
      item.repoName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.fullName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.primaryLanguage.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-cyber-cyan mb-1 uppercase tracking-wider">
            <History className="w-4 h-4" />
            <span>Persistent Workspace History</span>
          </div>
          <h1 className="text-2xl font-bold font-mono text-white tracking-tight">Repository History</h1>
          <p className="text-xs text-slate-400 mt-1">
            Persisted scans and codebase intelligence snapshots for your authenticated workspace.
          </p>
        </div>

        {/* Search */}
        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Filter repositories..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-void-900 border border-white/10 rounded-xl pl-9 pr-4 py-2 text-xs font-mono text-slate-200 placeholder-slate-500 focus:border-cyber-cyan/50 focus:outline-none"
          />
        </div>
      </div>

      {/* History Grid */}
      {isLoadingHistory ? (
        <div className="flex flex-col items-center justify-center p-12 space-y-3 bg-void-900/50 border border-white/10 rounded-2xl">
          <div className="w-8 h-8 rounded-full border-2 border-cyber-cyan border-t-transparent animate-spin" />
          <span className="text-xs font-mono text-slate-400">Loading database repository history...</span>
        </div>
      ) : filteredHistory.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-12 text-center bg-void-900/40 border border-white/10 rounded-2xl space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-cyber-cyan/10 border border-cyber-cyan/30 flex items-center justify-center text-cyber-cyan">
            <History className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-sm font-mono font-bold text-white">No Repository History Found</h3>
            <p className="text-xs text-slate-400 mt-1 max-w-sm">
              Connect a GitHub repository to analyze source files, AST symbols, and architecture telemetry.
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredHistory.map((item) => {
            const isCurrentlyActive = currentRepo?.fullName === item.fullName;

            return (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className={`relative rounded-2xl border p-5 transition-all flex flex-col justify-between space-y-4 ${
                  isCurrentlyActive
                    ? 'bg-void-900/90 border-cyber-cyan/50 shadow-glow-cyan'
                    : 'bg-void-900/60 border-white/10 hover:border-cyber-cyan/30 hover:bg-void-850'
                }`}
              >
                {/* Top Info */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono font-bold text-cyber-cyan uppercase">{item.provider}</span>
                      {isCurrentlyActive && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-cyber-cyan/20 text-cyber-cyan border border-cyber-cyan/40">
                          Active Context
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={item.healthGrade === 'A+' || item.healthGrade === 'A' ? 'healthy' : 'warning'}>
                        Grade {item.healthGrade} ({item.maintainabilityScore}/100)
                      </Badge>
                      <button
                        type="button"
                        onClick={() => deleteHistoryItem(item.id)}
                        className="p-1 text-slate-500 hover:text-cyber-rose transition-colors"
                        title="Remove from history"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div>
                    <h3 className="text-base font-bold font-mono text-white flex items-center gap-2">
                      <span>{item.repoName}</span>
                    </h3>
                    <div className="text-xs font-mono text-slate-400 truncate mt-0.5">{item.fullName}</div>
                  </div>
                </div>

                {/* Metrics Badges */}
                <div className="grid grid-cols-3 gap-2 py-2 px-3 bg-void-950/70 border border-white/5 rounded-xl text-[11px] font-mono">
                  <div>
                    <span className="text-slate-500 block text-[9px]">FILES</span>
                    <span className="text-slate-200 font-bold">{item.totalFiles} files</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[9px]">LOC</span>
                    <span className="text-slate-200 font-bold">{item.totalLoc.toLocaleString()}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[9px]">BRANCH</span>
                    <span className="text-cyber-cyan font-bold">{item.defaultBranch}</span>
                  </div>
                </div>

                {/* Tech Stack Badges */}
                <div className="flex flex-wrap gap-1.5">
                  {item.techStack.slice(0, 5).map((tech, idx) => (
                    <span
                      key={idx}
                      className="px-2 py-0.5 text-[10px] font-mono rounded-md bg-white/5 text-slate-300 border border-white/10"
                    >
                      {tech}
                    </span>
                  ))}
                  {item.techStack.length > 5 && (
                    <span className="px-2 py-0.5 text-[10px] font-mono rounded-md bg-white/5 text-slate-400">
                      +{item.techStack.length - 5} more
                    </span>
                  )}
                </div>

                {/* Footer Action */}
                <div className="flex items-center justify-between pt-3 border-t border-white/5 text-xs font-mono">
                  <div className="text-[10px] text-slate-500 flex items-center gap-1">
                    <Calendar className="w-3 h-3 text-slate-400" />
                    <span>{new Date(item.scannedAt).toLocaleDateString()}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSelect(item.id)}
                    className="flex items-center gap-1 text-cyber-cyan hover:text-white font-bold transition-colors"
                  >
                    <span>Open Analysis</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
};
