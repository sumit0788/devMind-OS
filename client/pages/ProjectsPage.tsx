import React, { useState } from 'react';
import { ProjectCard } from '../components/projects/ProjectCard';
import { CreateProjectModal } from '../components/projects/CreateProjectModal';
import { Button } from '../components/ui/Button';
import { mockProjects } from '../data/mockPhase2Data';
import type { Project } from '../types';
import { FolderGit2, Plus, Search } from 'lucide-react';

export const ProjectsPage: React.FC = () => {
  const [projects, setProjects] = useState<Project[]>(mockProjects);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const handleCreateProject = (newProj: Partial<Project>) => {
    const created: Project = {
      id: `prj_${Date.now()}`,
      name: newProj.name || 'New Project',
      slug: newProj.slug || 'new-project',
      description: newProj.description || 'DevMind OS Engineering Project',
      visibility: newProj.visibility || 'private',
      techStack: newProj.techStack || ['React', 'TypeScript'],
      framework: newProj.framework || 'React',
      language: newProj.language || 'TypeScript',
      repoUrl: newProj.repoUrl || 'https://github.com/devmind-os/new-project',
      image: newProj.image || 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=600&auto=format&fit=crop&q=80',
      tags: newProj.tags || ['Core'],
      deployEnv: newProj.deployEnv || 'AWS EKS',
      healthScore: 98,
      branchesCount: 2,
      commitsCount: 12,
      updatedAt: 'Just now',
      aiIndexingProgress: 100,
    };
    setProjects((prev) => [created, ...prev]);
  };

  const filteredProjects = projects.filter(
    (p) =>
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.framework.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-8 font-sans select-none pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-white/10 pb-6 gap-4">
        <div>
          <h1 className="text-2xl font-bold font-mono tracking-tight text-white flex items-center gap-2">
            <FolderGit2 className="w-6 h-6 text-cyber-cyan" />
            <span>Engineering Projects</span>
          </h1>
          <p className="text-xs text-slate-400 font-mono mt-1">
            MANAGE SOFTWARE REPOSITORIES • AI AST INDEXED
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button
            variant="primary"
            size="sm"
            onClick={() => setIsCreateModalOpen(true)}
            leftIcon={<Plus className="w-4 h-4" />}
          >
            Create New Project
          </Button>
        </div>
      </div>

      {/* Search Bar */}
      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Filter projects by name or technology..."
          className="w-full bg-void-900 border border-white/10 text-slate-100 placeholder-slate-500 rounded-xl text-sm pl-10 pr-4 py-2.5 outline-none focus:border-cyber-cyan font-sans"
        />
      </div>

      {/* Project Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredProjects.map((p) => (
          <ProjectCard key={p.id} project={p} />
        ))}
      </div>

      <CreateProjectModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onCreate={handleCreateProject}
      />
    </div>
  );
};
