import React from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { AmbientCanvas } from '../components/ui/AmbientCanvas';
import { AlertOctagon, ArrowLeft } from 'lucide-react';

export const NotFoundPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-void-950 flex items-center justify-center p-4 relative font-sans text-center">
      <AmbientCanvas />

      <div className="relative z-10 max-w-md space-y-6">
        <div className="mx-auto w-16 h-16 rounded-2xl bg-cyber-rose/10 border border-cyber-rose/30 flex items-center justify-center shadow-glow-rose">
          <AlertOctagon className="w-8 h-8 text-cyber-rose animate-pulse" />
        </div>

        <div className="space-y-2">
          <h1 className="text-4xl font-extrabold font-mono text-white">404 — PAGE NOT FOUND</h1>
          <p className="text-xs font-mono text-cyber-rose">
            ERR_SYSTEM_PATH_UNRESOLVED • RESOURCE OUT OF OS MEMORY BOUNDS
          </p>
          <p className="text-sm text-slate-400">
            The target route does not exist in the DevMind OS kernel filesystem.
          </p>
        </div>

        <Link to="/app/overview" className="inline-block">
          <Button variant="primary" size="md" leftIcon={<ArrowLeft className="w-4 h-4" />}>
            Return to OS Workspace
          </Button>
        </Link>
      </div>
    </div>
  );
};
