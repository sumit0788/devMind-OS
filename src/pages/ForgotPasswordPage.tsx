import React from 'react';
import { Link } from 'react-router-dom';
import { Card } from '../components/ui/Card';
import { AmbientCanvas } from '../components/ui/AmbientCanvas';
import { Cpu, ArrowLeft } from 'lucide-react';

export const ForgotPasswordPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-void-950 flex items-center justify-center p-4 relative font-sans select-none">
      <AmbientCanvas />

      <div className="relative z-10 w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <Link to="/" className="inline-flex items-center gap-3 group">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-tr from-cyber-cyan to-cyber-indigo shadow-glow-cyan group-hover:scale-105 transition-transform">
              <Cpu className="h-6 w-6 text-void-950" />
            </div>
            <span className="text-2xl font-bold font-mono tracking-tight text-white">
              DevMind OS
            </span>
          </Link>
          <p className="text-xs text-slate-400 font-mono">
            FORGOT PASSWORD
          </p>
        </div>

        <Card interactive={false} className="p-8 space-y-5 border-white/15 bg-void-850/90 shadow-2xl">
          <div className="space-y-5">
          <p className="text-sm text-slate-200 leading-relaxed">
            Resetting a password by email is not available, because this server cannot send emails yet.
          </p>
          <p className="text-xs text-slate-400 leading-relaxed">
            If the same email address belongs to your Google or GitHub account, sign in with that button instead. It
            opens the same DevMind OS account.
          </p>
          </div>
        </Card>

        <div className="text-center">
          <Link to="/login" className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white transition-colors">
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Sign In</span>
          </Link>
        </div>
      </div>
    </div>
  );
};
