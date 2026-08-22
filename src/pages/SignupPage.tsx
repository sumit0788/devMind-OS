import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { AmbientCanvas } from '../components/ui/AmbientCanvas';
import { useAuth } from '../context/AuthContext';
import { Cpu, Mail, Lock, User as UserIcon, Layers, ArrowRight } from 'lucide-react';
import type { User } from '../types';

export const SignupPage: React.FC = () => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [workspaceName, setWorkspaceName] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    const newUser: User = {
      id: 'usr_new_1',
      name: name || 'DevMind Developer',
      email: email || 'developer@devmind.os',
      provider: 'jwt',
      role: 'Engineering Lead',
      workspace: workspaceName || 'Acme Platform',
    };

    setTimeout(() => {
      login(newUser);
      setIsLoading(false);
      navigate('/app/overview');
    }, 500);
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
            PROVISION NEW ENGINEERING WORKSPACE
          </p>
        </div>

        <Card interactive={false} className="p-8 space-y-5 border-white/15 bg-void-850/90 shadow-2xl">
          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Full Name"
              type="text"
              placeholder="Elena Rostova"
              value={name}
              onChange={(e) => setName(e.target.value)}
              leftIcon={<UserIcon className="w-4 h-4 text-slate-400" />}
              required
            />

            <Input
              label="Engineering Email"
              type="email"
              placeholder="elena.rostova@acme.dev"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              leftIcon={<Mail className="w-4 h-4 text-slate-400" />}
              required
            />

            <Input
              label="Workspace Title"
              type="text"
              placeholder="Acme Core Platform Squad"
              value={workspaceName}
              onChange={(e) => setWorkspaceName(e.target.value)}
              leftIcon={<Layers className="w-4 h-4 text-slate-400" />}
              required
            />

            <Input
              label="Password"
              type="password"
              placeholder="••••••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              leftIcon={<Lock className="w-4 h-4 text-slate-400" />}
              required
            />

            <Button
              type="submit"
              variant="primary"
              size="md"
              className="w-full mt-2"
              isLoading={isLoading}
              rightIcon={<ArrowRight className="w-4 h-4" />}
            >
              Provision OS Workspace
            </Button>
          </form>
        </Card>

        <div className="text-center text-xs text-slate-500">
          Already have an OS workspace?{' '}
          <Link to="/login" className="text-cyber-cyan font-semibold hover:underline">
            Sign In
          </Link>
        </div>
      </div>
    </div>
  );
};
