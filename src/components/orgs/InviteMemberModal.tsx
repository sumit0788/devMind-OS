import React, { useState } from 'react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Mail, UserPlus, Check } from 'lucide-react';

interface InviteMemberModalProps {
  isOpen: boolean;
  onClose: () => void;
  onInvite: (email: string, role: 'Owner' | 'Admin' | 'Developer' | 'Viewer') => void;
}

export const InviteMemberModal: React.FC<InviteMemberModalProps> = ({
  isOpen,
  onClose,
  onInvite,
}) => {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'Owner' | 'Admin' | 'Developer' | 'Viewer'>('Developer');

  const roles = [
    { name: 'Owner', desc: 'Full administrative control, billing, and org deletion privileges.' },
    { name: 'Admin', desc: 'Manage team members, provisioning DevBoxes, and cluster settings.' },
    { name: 'Developer', desc: 'Push code, trigger CI/CD pipelines, and scale DevBoxes.' },
    { name: 'Viewer', desc: 'Read-only access to code graphs, metrics, and build logs.' },
  ] as const;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    onInvite(email, role);
    setEmail('');
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Invite Engineer to Organization" maxWidth="lg">
      <form onSubmit={handleSubmit} className="space-y-5 pt-2">
        <Input
          label="Engineer Email Address"
          type="email"
          placeholder="colleague@company.dev"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          leftIcon={<Mail className="w-4 h-4 text-slate-400" />}
          required
        />

        <div className="space-y-2 text-left">
          <label className="block text-xs font-semibold text-slate-300">Assign RBAC Role</label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {roles.map((r) => (
              <button
                type="button"
                key={r.name}
                onClick={() => setRole(r.name)}
                className={`p-3 rounded-xl border text-left transition-all ${
                  role === r.name
                    ? 'bg-cyber-cyan/10 border-cyber-cyan text-white shadow-glow-cyan'
                    : 'bg-void-900 border-white/10 text-slate-400 hover:text-slate-200'
                }`}
              >
                <div className="flex items-center justify-between font-mono font-bold text-xs">
                  <span>{r.name}</span>
                  {role === r.name && <Check className="w-4 h-4 text-cyber-cyan" />}
                </div>
                <p className="text-[11px] text-slate-400 font-sans mt-1 leading-snug">{r.desc}</p>
              </button>
            ))}
          </div>
        </div>

        <div className="pt-4 flex items-center justify-end gap-3 border-t border-white/10">
          <Button variant="ghost" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" size="sm" type="submit" leftIcon={<UserPlus className="w-4 h-4" />}>
            Send Invitation
          </Button>
        </div>
      </form>
    </Modal>
  );
};
