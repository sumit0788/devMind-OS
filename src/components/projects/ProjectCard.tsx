import React from 'react';
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';
import type { Project } from '../../types';
import { Terminal, ArrowUpRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface ProjectCardProps {
  project: Project;
}

export const ProjectCard: React.FC<ProjectCardProps> = ({ project }) => {
  const navigate = useNavigate();

  return (
    <Card
      interactive
      glowColor="cyan"
      onClick={() => navigate(`/app/projects/${project.id}`)}
      className="p-5 flex flex-col justify-between space-y-4 group"
    >
      <div className="space-y-3">
        {/* Top Header */}
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyber-cyan/30 to-blue-600/30 border border-cyber-cyan/40 flex items-center justify-center shrink-0 text-cyber-cyan font-bold font-mono group-hover:scale-105 transition-transform">
              {project.name ? project.name[0].toUpperCase() : 'P'}
            </div>
            <div>
              <h3 className="text-base font-bold font-mono text-white group-hover:text-cyber-cyan transition-colors flex items-center gap-1.5">
                <span>{project.name}</span>
                <ArrowUpRight className="w-4 h-4 text-slate-500 group-hover:text-cyber-cyan transition-colors" />
              </h3>
              <p className="text-xs text-slate-400 font-mono">{project.framework} • {project.language}</p>
            </div>
          </div>

          <Badge variant={project.visibility === 'private' ? 'active' : 'healthy'} size="sm">
            {project.visibility}
          </Badge>
        </div>

        <p className="text-xs text-slate-300 line-clamp-2 leading-relaxed font-sans">
          {project.description}
        </p>

        {/* Tech Stack Tags */}
        <div className="flex flex-wrap gap-1.5 pt-1">
          {project.tags.map((t, idx) => (
            <span
              key={idx}
              className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-void-900 text-slate-300 border border-white/10"
            >
              {t}
            </span>
          ))}
        </div>
      </div>

      {/* Footer Metrics */}
      <div className="pt-3 border-t border-white/10 flex items-center justify-between text-xs font-mono text-slate-400">
        <div className="flex items-center gap-1.5">
          <Terminal className="w-3.5 h-3.5 text-cyber-cyan" />
          <span className="truncate max-w-[140px]">{project.deployEnv}</span>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-cyber-emerald font-bold">{project.healthScore}% SLA</span>
        </div>
      </div>
    </Card>
  );
};
