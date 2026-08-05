import React, { useState } from 'react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import type { Project } from '../../types';
import { FolderGit2, Code2, Globe, Terminal, ArrowRight } from 'lucide-react';

interface CreateProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (project: Partial<Project>) => void;
}

export const CreateProjectModal: React.FC<CreateProjectModalProps> = ({
  isOpen,
  onClose,
  onCreate,
}) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [visibility, setVisibility] = useState<'public' | 'private' | 'internal'>('private');
  const [framework, setFramework] = useState('React 18');
  const [language, setLanguage] = useState('TypeScript');
  const [repoUrl, setRepoUrl] = useState('https://github.com/devmind-os/new-project');
  const [deployEnv, setDeployEnv] = useState('AWS EKS (us-east-1)');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    onCreate({
      name,
      slug: name.toLowerCase().replace(/\s+/g, '-'),
      description,
      visibility,
      framework,
      language,
      techStack: [framework, language, 'Tailwind CSS', 'Vite'],
      repoUrl,
      deployEnv,
      image: 'https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=600&auto=format&fit=crop&q=80',
      tags: [framework, language, 'Cloud'],
      healthScore: 98,
      branchesCount: 4,
      commitsCount: 120,
      updatedAt: 'Just now',
      aiIndexingProgress: 100,
    });

    setName('');
    setDescription('');
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Create New Engineering Project" maxWidth="xl">
      <form onSubmit={handleSubmit} className="space-y-4 pt-2 max-h-[75vh] overflow-y-auto pr-1">
        <Input
          label="Project Name"
          placeholder="e.g. Passkey Identity Engine"
          value={name}
          onChange={(e) => setName(e.target.value)}
          leftIcon={<FolderGit2 className="w-4 h-4 text-slate-400" />}
          required
        />

        <div className="space-y-1.5 text-left">
          <label className="block text-xs font-semibold text-slate-300">Description</label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Brief technical architecture description..."
            className="w-full bg-void-900 border border-white/10 text-slate-100 placeholder-slate-500 rounded-xl text-sm p-3 outline-none focus:border-cyber-cyan font-sans"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Framework / Core Tech"
            placeholder="React 18 / Next.js / Go"
            value={framework}
            onChange={(e) => setFramework(e.target.value)}
            leftIcon={<Code2 className="w-4 h-4 text-slate-400" />}
            required
          />

          <Input
            label="Primary Language"
            placeholder="TypeScript / Go / Rust"
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            leftIcon={<Code2 className="w-4 h-4 text-slate-400" />}
            required
          />
        </div>

        <Input
          label="Repository URL"
          placeholder="https://github.com/org/repo"
          value={repoUrl}
          onChange={(e) => setRepoUrl(e.target.value)}
          leftIcon={<Globe className="w-4 h-4 text-slate-400" />}
          required
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5 text-left">
            <label className="block text-xs font-semibold text-slate-300">Visibility</label>
            <select
              value={visibility}
              onChange={(e) => setVisibility(e.target.value as 'public' | 'private' | 'internal')}
              className="w-full bg-void-900 border border-white/10 text-slate-100 rounded-xl text-sm p-2.5 outline-none focus:border-cyber-cyan font-sans"
            >
              <option value="private">Private (Encrypted)</option>
              <option value="internal">Internal (Org Only)</option>
              <option value="public">Public Open Source</option>
            </select>
          </div>

          <Input
            label="Deployment Environment"
            placeholder="AWS EKS / Vercel / GCP"
            value={deployEnv}
            onChange={(e) => setDeployEnv(e.target.value)}
            leftIcon={<Terminal className="w-4 h-4 text-slate-400" />}
            required
          />
        </div>

        <div className="pt-4 flex items-center justify-end gap-3 border-t border-white/10">
          <Button variant="ghost" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" size="sm" type="submit" rightIcon={<ArrowRight className="w-4 h-4" />}>
            Create Project
          </Button>
        </div>
      </form>
    </Modal>
  );
};
