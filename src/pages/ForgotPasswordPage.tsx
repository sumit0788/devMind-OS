import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { AmbientCanvas } from '../components/ui/AmbientCanvas';
import { Cpu, Mail, ArrowLeft, CheckCircle2 } from 'lucide-react';

export const ForgotPasswordPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [isSent, setIsSent] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    setTimeout(() => {
      setIsLoading(false);
      setIsSent(true);
    }, 600);
  };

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
            RECOVER SESSION KEY
          </p>
        </div>

        <Card interactive={false} className="p-8 space-y-5 border-white/15 bg-void-850/90 shadow-2xl">
          {isSent ? (
            <div className="text-center space-y-4 py-4">
              <CheckCircle2 className="w-12 h-12 text-cyber-emerald mx-auto animate-bounce" />
              <h3 className="text-lg font-bold text-white">Recovery Token Dispatched</h3>
              <p className="text-xs text-slate-300">
                We sent a secure master key reset link to <span className="font-mono text-cyber-cyan">{email}</span>.
              </p>
              <Link to="/login" className="inline-block pt-2">
                <Button variant="secondary" size="sm">
                  Return to Sign In
                </Button>
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <p className="text-xs text-slate-300">
                Enter your registered engineering email address to receive a secure session recovery key.
              </p>
              <Input
                label="Engineering Email"
                type="email"
                placeholder="alex.rivera@devmind.os"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                leftIcon={<Mail className="w-4 h-4 text-slate-400" />}
                required
              />

              <Button
                type="submit"
                variant="primary"
                size="md"
                className="w-full"
                isLoading={isLoading}
              >
                Send Recovery Token
              </Button>
            </form>
          )}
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
