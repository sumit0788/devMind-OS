import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { mockProjects } from '../data/mockPhase2Data';
import { ProjectOverviewTab } from '../components/project-dashboard/ProjectOverviewTab';
import { ProjectActivityTab } from '../components/project-dashboard/ProjectActivityTab';
import { ProjectInsightsTab } from '../components/project-dashboard/ProjectInsightsTab';
import { ProjectRepositoryTab } from '../components/project-dashboard/ProjectRepositoryTab';
import { ProjectArchitectureTab } from '../components/project-dashboard/ProjectArchitectureTab';
import { ProjectDocsTab } from '../components/project-dashboard/ProjectDocsTab';
import { ProjectDeploymentsTab } from '../components/project-dashboard/ProjectDeploymentsTab';
import { ProjectTeamTab } from '../components/project-dashboard/ProjectTeamTab';
import { ProjectSettingsTab } from '../components/project-dashboard/ProjectSettingsTab';
import { Badge } from '../components/ui/Badge';
import { ArrowLeft } from 'lucide-react';
import { clsx } from 'clsx';

export const ProjectDetailPage: React.FC = () => {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<
    'overview' | 'activity' | 'insights' | 'repository' | 'architecture' | 'docs' | 'deployments' | 'team' | 'settings'
  >('overview');

  const project = mockProjects.find((p) => p.id === projectId) || mockProjects[0];

  const tabs = [
    { id: 'overview', label: 'Overview' },
    { id: 'activity', label: 'Activity' },
    { id: 'insights', label: 'Insights' },
    { id: 'repository', label: 'Repository' },
    { id: 'architecture', label: 'Architecture' },
    { id: 'docs', label: 'Documentation' },
    { id: 'deployments', label: 'Deployments' },
    { id: 'team', label: 'Team' },
    { id: 'settings', label: 'Settings' },
  ] as const;

  return (
    <div className="space-y-6 font-sans select-none pb-12">
      {/* Back Button & Title Header */}
      <div className="space-y-3">
        <button
          type="button"
          onClick={() => navigate('/app/projects')}
          className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Projects</span>
        </button>

        <div className="flex flex-wrap items-center justify-between border-b border-white/10 pb-4 gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-cyber-cyan/30 to-blue-600/30 border border-cyber-cyan/40 flex items-center justify-center shrink-0 text-cyber-cyan font-bold text-lg font-mono">
              {project.name ? project.name[0].toUpperCase() : 'P'}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-bold font-mono text-white">{project.name}</h1>
                <Badge variant="healthy" size="sm">
                  {project.visibility}
                </Badge>
              </div>
              <p className="text-xs text-slate-400 font-mono mt-0.5">{project.description}</p>
            </div>
          </div>
        </div>
      </div>

      {/* 9-Tab Navigation Bar */}
      <div className="flex items-center gap-1 border-b border-white/10 overflow-x-auto no-scrollbar pb-1">
        {tabs.map((t) => (
          <button
            type="button"
            key={t.id}
            onClick={() => setActiveTab(t.id)}
            className={clsx(
              'px-4 py-2 text-xs font-mono font-bold rounded-xl whitespace-nowrap transition-all outline-none focus-visible:ring-2 focus-visible:ring-cyber-cyan',
              activeTab === t.id
                ? 'bg-cyber-cyan/20 text-cyber-cyan border border-cyber-cyan/30 shadow-glow-cyan'
                : 'text-slate-400 hover:text-white hover:bg-white/5'
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab Content Display */}
      <div>
        {activeTab === 'overview' && <ProjectOverviewTab project={project} />}
        {activeTab === 'activity' && <ProjectActivityTab />}
        {activeTab === 'insights' && <ProjectInsightsTab />}
        {activeTab === 'repository' && <ProjectRepositoryTab />}
        {activeTab === 'architecture' && <ProjectArchitectureTab />}
        {activeTab === 'docs' && <ProjectDocsTab />}
        {activeTab === 'deployments' && <ProjectDeploymentsTab />}
        {activeTab === 'team' && <ProjectTeamTab />}
        {activeTab === 'settings' && <ProjectSettingsTab project={project} />}
      </div>
    </div>
  );
};
