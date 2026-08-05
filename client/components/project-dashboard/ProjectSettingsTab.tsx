import React from 'react';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import type { Project } from '../../types';

interface ProjectSettingsTabProps {
  project: Project;
}

export const ProjectSettingsTab: React.FC<ProjectSettingsTabProps> = ({ project }) => {
  return (
    <Card interactive={false} className="p-6 space-y-6 max-w-2xl font-sans text-xs">
      <h3 className="text-base font-bold font-mono text-white">Project Settings</h3>

      <div className="space-y-4">
        <Input label="Project Title" defaultValue={project.name} />
        <Input label="Repository URL" defaultValue={project.repoUrl} />
        <Input label="Deployment Target" defaultValue={project.deployEnv} />

        <div className="pt-4 border-t border-white/10 flex items-center justify-between">
          <Button variant="primary" size="sm" onClick={() => alert('Project settings saved.')}>
            Save Changes
          </Button>

          <Button variant="danger" size="sm" onClick={() => alert('Danger Zone: Project archive request submitted.')}>
            Archive Project
          </Button>
        </div>
      </div>
    </Card>
  );
};
