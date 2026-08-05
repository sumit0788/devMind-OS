import React from 'react';
import { GitProviderConnect } from '../components/repository/GitProviderConnect';
import { RepoHealthCard } from '../components/repository/RepoHealthCard';
import { mockRepoStats, mockCommits } from '../data/mockPhase2Data';
import { GitBranch } from 'lucide-react';

export const RepositoryConnectPage: React.FC = () => {
  return (
    <div className="space-y-8 font-sans select-none pb-12">
      <div className="border-b border-white/10 pb-6">
        <h1 className="text-2xl font-bold font-mono tracking-tight text-white flex items-center gap-2">
          <GitBranch className="w-6 h-6 text-cyber-cyan" />
          <span>Repository & Git Integration Center</span>
        </h1>
        <p className="text-xs text-slate-400 font-mono mt-1">
          CONNECT PROVIDERS • UPLOAD ARCHIVES • REPO TELEMETRY
        </p>
      </div>

      {/* Integrations */}
      <GitProviderConnect />

      {/* Repository Stats & History */}
      <RepoHealthCard stats={mockRepoStats} commits={mockCommits} />
    </div>
  );
};
