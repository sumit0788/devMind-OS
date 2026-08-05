import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { AmbientCanvas } from '../components/ui/AmbientCanvas';
import { useAuth } from '../context/AuthContext';
import { Cpu, Mail, Lock, GitBranch, ArrowRight, Sparkles } from 'lucide-react';

export const LoginPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    setTimeout(() => {
      login(email || 'alex.rivera@devmind.os');
      setIsLoading(false);
      navigate('/app/overview');
    }, 600);
  };

  const handleDemoSignIn = () => {
    setIsLoading(true);
    setTimeout(() => {
      login('alex.rivera@devmind.os');
      setIsLoading(false);
      navigate('/app/overview');
    }, 500);
  };

  return (
    <div className="min-h-screen bg-void-950 flex items-center justify-center p-4 relative font-sans select-none">
      <AmbientCanvas />

      <div className="relative z-10 w-full max-w-md space-y-6">
        {/* Brand Header */}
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
            AUTHENTICATE SESSION • ACCESS ENGINEERING WORKSPACE
          </p>
        </div>

        {/* Card Form */}
        <Card interactive={false} className="p-8 space-y-6 border-white/15 bg-void-850/90 shadow-2xl">
          {/* Quick Demo Access Button */}
          <div className="p-3 rounded-xl bg-cyber-cyan/10 border border-cyber-cyan/30 flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-mono text-cyber-cyan">
              <Sparkles className="w-4 h-4" />
              <span>1-Click Demo Sign In</span>
            </div>
            <Button variant="primary" size="sm" onClick={handleDemoSignIn} isLoading={isLoading}>
              Demo Session
            </Button>
          </div>

          <div className="relative flex items-center justify-center">
            <div className="border-t border-white/10 w-full" />
            <span className="bg-void-850 px-3 text-[10px] font-mono text-slate-500 uppercase shrink-0">
              or enter credentials
            </span>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Engineering Email"
              type="email"
              placeholder="alex.rivera@devmind.os"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              leftIcon={<Mail className="w-4 h-4 text-slate-400" />}
              required
            />

            <Input
              label="Master Key / Password"
              type="password"
              placeholder="••••••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              leftIcon={<Lock className="w-4 h-4 text-slate-400" />}
              required
            />

            <div className="flex items-center justify-between text-xs">
              <label className="flex items-center gap-2 text-slate-400 cursor-pointer">
                <input type="checkbox" defaultChecked className="rounded bg-void-900 border-white/10 text-cyber-cyan" />
                <span>Remember session</span>
              </label>
              <Link to="/forgot-password" className="text-cyber-cyan hover:underline">
                Forgot key?
              </Link>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="md"
              className="w-full"
              isLoading={isLoading}
              rightIcon={<ArrowRight className="w-4 h-4" />}
            >
              Sign In to OS Shell
            </Button>
          </form>

          {/* Social SSO Options */}
          <div className="space-y-2 pt-2 border-t border-white/10">
            <Button
              variant="secondary"
              size="sm"
              className="w-full justify-center"
              onClick={handleDemoSignIn}
              leftIcon={<GitBranch className="w-4 h-4" />}
            >
              Continue with Enterprise SSO
            </Button>
          </div>
        </Card>

        {/* Footer info */}
        <div className="text-center text-xs text-slate-500">
          Don't have an OS workspace?{' '}
          <Link to="/signup" className="text-cyber-cyan font-semibold hover:underline">
            Register team workspace
          </Link>
        </div>
      </div>
    </div>
  );
};
