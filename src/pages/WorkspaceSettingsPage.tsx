import React, { useState } from 'react';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { CreateWorkspaceModal } from '../components/workspace/CreateWorkspaceModal';
import { useAuth } from '../context/AuthContext';
import { Layers, Plus } from 'lucide-react';

export const WorkspaceSettingsPage: React.FC = () => {
  const { currentWorkspace } = useAuth();
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  return (
    <div className="space-y-8 font-sans select-none pb-12">
      <div className="flex items-center justify-between border-b border-white/10 pb-6">
        <div>
          <h1 className="text-2xl font-bold font-mono tracking-tight text-white flex items-center gap-2">
            <Layers className="w-6 h-6 text-cyber-cyan" />
            <span>Workspace Settings</span>
          </h1>
          <p className="text-xs text-slate-400 font-mono mt-1">
            ACTIVE WORKSPACE: {currentWorkspace.name}
          </p>
        </div>

        <Button
          variant="primary"
          size="sm"
          onClick={() => setIsCreateModalOpen(true)}
          leftIcon={<Plus className="w-4 h-4" />}
        >
          Create Workspace
        </Button>
      </div>

      <div className="max-w-2xl space-y-6">
        <Card interactive={false} className="p-6 space-y-4">
          <h3 className="text-sm font-bold font-mono text-white">General Configuration</h3>
          <Input label="Workspace Name" defaultValue={currentWorkspace.name} />
          <Input label="Workspace Slug" defaultValue={currentWorkspace.slug} readOnly />
          <Input label="Cloud Region" defaultValue={currentWorkspace.region} readOnly />

          <div className="pt-2 border-t border-white/10 flex justify-end">
            <Button variant="primary" size="sm" onClick={() => alert('Workspace settings saved.')}>
              Save Workspace
            </Button>
          </div>
        </Card>
      </div>

      <CreateWorkspaceModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onCreate={(name, region) => {
          alert(`Provisioned new workspace "${name}" in region ${region}`);
        }}
      />
    </div>
  );
};
