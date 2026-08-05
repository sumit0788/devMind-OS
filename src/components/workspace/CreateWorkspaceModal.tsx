import React, { useState } from 'react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Layers, ArrowRight } from 'lucide-react';

interface CreateWorkspaceModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (name: string, region: string) => void;
}

export const CreateWorkspaceModal: React.FC<CreateWorkspaceModalProps> = ({
  isOpen,
  onClose,
  onCreate,
}) => {
  const [name, setName] = useState('');
  const [region, setRegion] = useState('us-east-1 (N. Virginia)');
  const [plan, setPlan] = useState<'Developer' | 'Team Pro' | 'Enterprise OS'>('Enterprise OS');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onCreate(name, region);
    setName('');
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Create New OS Workspace" maxWidth="md">
      <form onSubmit={handleSubmit} className="space-y-4 pt-2">
        <Input
          label="Workspace Name"
          placeholder="e.g. Payments & Core Engine"
          value={name}
          onChange={(e) => setName(e.target.value)}
          leftIcon={<Layers className="w-4 h-4 text-slate-400" />}
          required
        />

        <div className="space-y-1.5 text-left">
          <label className="block text-xs font-semibold text-slate-300">Cloud Region</label>
          <div className="relative">
            <select
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              className="w-full bg-void-900 border border-white/10 text-slate-100 rounded-xl text-sm p-2.5 outline-none focus:border-cyber-cyan font-sans"
            >
              <option value="us-east-1 (N. Virginia)">us-east-1 (N. Virginia)</option>
              <option value="eu-west-1 (Ireland)">eu-west-1 (Ireland)</option>
              <option value="us-west-2 (Oregon)">us-west-2 (Oregon)</option>
              <option value="ap-northeast-1 (Tokyo)">ap-northeast-1 (Tokyo)</option>
            </select>
          </div>
        </div>

        <div className="space-y-1.5 text-left">
          <label className="block text-xs font-semibold text-slate-300">Subscription Tier</label>
          <div className="grid grid-cols-3 gap-2">
            {(['Developer', 'Team Pro', 'Enterprise OS'] as const).map((p) => (
              <button
                type="button"
                key={p}
                onClick={() => setPlan(p)}
                className={`p-2.5 rounded-xl border text-xs font-mono font-semibold transition-all ${
                  plan === p
                    ? 'bg-cyber-cyan/20 border-cyber-cyan text-cyber-cyan shadow-glow-cyan'
                    : 'bg-void-900 border-white/10 text-slate-400 hover:text-white'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        <div className="pt-4 flex items-center justify-end gap-3 border-t border-white/10">
          <Button variant="ghost" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" size="sm" type="submit" rightIcon={<ArrowRight className="w-4 h-4" />}>
            Provision Workspace
          </Button>
        </div>
      </form>
    </Modal>
  );
};
