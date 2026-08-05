import React, { useState } from 'react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Building2, Globe, ArrowRight } from 'lucide-react';

interface CreateOrgModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (name: string, domain: string) => void;
}

export const CreateOrgModal: React.FC<CreateOrgModalProps> = ({
  isOpen,
  onClose,
  onCreate,
}) => {
  const [name, setName] = useState('');
  const [domain, setDomain] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onCreate(name, domain);
    setName('');
    setDomain('');
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Create Engineering Organization" maxWidth="md">
      <form onSubmit={handleSubmit} className="space-y-4 pt-2">
        <Input
          label="Organization Name"
          placeholder="e.g. Acme Technologies, Inc."
          value={name}
          onChange={(e) => setName(e.target.value)}
          leftIcon={<Building2 className="w-4 h-4 text-slate-400" />}
          required
        />

        <Input
          label="Verified Email Domain"
          placeholder="acme.dev"
          value={domain}
          onChange={(e) => setDomain(e.target.value)}
          leftIcon={<Globe className="w-4 h-4 text-slate-400" />}
          required
        />

        <div className="pt-4 flex items-center justify-end gap-3 border-t border-white/10">
          <Button variant="ghost" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" size="sm" type="submit" rightIcon={<ArrowRight className="w-4 h-4" />}>
            Create Organization
          </Button>
        </div>
      </form>
    </Modal>
  );
};
