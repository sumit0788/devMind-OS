import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Card } from '../components/ui/Card';
import { AmbientCanvas } from '../components/ui/AmbientCanvas';
import { useAuth } from '../context/AuthContext';
import {
  Cpu,
  Mail,
  ArrowRight,
  ShieldCheck,
  UserPlus,
  UserCheck,
  Sparkles,
  Zap,
  Network,
  Lock as LockIcon,
} from 'lucide-react';
import type { User } from '../types';
import { BACKEND_URL } from '../config/apiConfig';

export const LoginPage: React.FC = () => {
  const [isSignUpMode, setIsSignUpMode] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('sumitpandey7820@gmail.com');
  const [password, setPassword] = useState('••••••••••••');
  const [isLoading, setIsLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleGoogleLogin = () => {
    window.location.href = `${BACKEND_URL}/auth/google`;
  };

  const handleGithubLogin = () => {
    window.location.href = `${BACKEND_URL}/auth/github`;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    const userName = name.trim() || email.split('@')[0] || 'Sumit Pandey';

    const newUser: User = {
      id: `usr_${Date.now()}`,
      name: userName,
      email: email || 'sumitpandey7820@gmail.com',
      provider: 'jwt',
      role: 'Senior Software Architect',
      workspace: 'DevMind Core Platform',
    };

    setTimeout(() => {
      login(newUser);
      setIsLoading(false);
      navigate('/app/overview');
    }, 400);
  };

  return (
    <div className="min-h-screen bg-void-950 flex items-center justify-center p-4 sm:p-8 lg:p-12 relative font-sans select-none overflow-hidden">
      {/* Background Canvas & Ambient Glowing Orbits */}
      <AmbientCanvas />
      <div className="absolute top-1/4 left-1/6 w-[500px] h-[500px] bg-cyber-cyan/10 rounded-full blur-[140px] pointer-events-none animate-pulse" />
      <div className="absolute bottom-1/4 right-1/6 w-[500px] h-[500px] bg-purple-600/10 rounded-full blur-[140px] pointer-events-none" />

      {/* Main Split Grid Layout */}
      <div className="relative z-10 w-full max-w-6xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left Hero Section: DevMind OS Showcase (Hidden on small mobile, visible on desktop) */}
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5 }}
          className="lg:col-span-6 space-y-6 text-left hidden lg:block pr-6"
        >
          <Link to="/" className="inline-flex items-center gap-3 group">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-tr from-cyber-cyan to-blue-600 shadow-neon-glow group-hover:scale-105 transition-transform">
              <Cpu className="h-7 w-7 text-void-950 stroke-[2.5]" />
            </div>
            <div>
              <span className="text-3xl font-extrabold font-mono tracking-tight text-white block">
                DevMind OS
              </span>
              <span className="text-xs font-mono text-cyber-cyan uppercase tracking-widest font-semibold">
                Developer Intelligence Platform
              </span>
            </div>
          </Link>

          <h1 className="text-3xl sm:text-4xl font-extrabold text-white leading-tight tracking-tight">
            The AI Platform That Explains <span className="cyber-gradient-text">WHY Code Matters</span>
          </h1>

          <p className="text-sm text-slate-300 leading-relaxed max-w-xl">
            DevMind OS analyzes AST tree structures, computes component blast radius, scans security vulnerabilities, and answers architecture questions with 100% repository grounding.
          </p>

          {/* Feature Highlights Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 font-mono text-xs">
            <div className="p-3.5 rounded-2xl bg-void-900/80 border border-white/15 space-y-1.5 backdrop-blur-xl">
              <div className="flex items-center gap-2 font-bold text-cyber-cyan">
                <Network className="w-4 h-4 text-cyber-cyan" />
                <span>Babel AST Engine</span>
              </div>
              <p className="text-[11px] text-slate-400 font-sans leading-normal">
                Generates digital twin dependency graphs across all source modules.
              </p>
            </div>

            <div className="p-3.5 rounded-2xl bg-void-900/80 border border-white/15 space-y-1.5 backdrop-blur-xl">
              <div className="flex items-center gap-2 font-bold text-cyber-cyan">
                <ShieldCheck className="w-4 h-4 text-cyber-cyan" />
                <span>Static Security Radar</span>
              </div>
              <p className="text-[11px] text-slate-400 font-sans leading-normal">
                Detects CORS misconfigurations, unflagged cookies, & secret leaks.
              </p>
            </div>

            <div className="p-3.5 rounded-2xl bg-void-900/80 border border-white/15 space-y-1.5 backdrop-blur-xl">
              <div className="flex items-center gap-2 font-bold text-cyber-cyan">
                <Sparkles className="w-4 h-4 text-cyber-cyan" />
                <span>Gemini 3.6 Flash</span>
              </div>
              <p className="text-[11px] text-slate-400 font-sans leading-normal">
                Grounded LLM reasoning over exact symbol definitions & call chains.
              </p>
            </div>

            <div className="p-3.5 rounded-2xl bg-void-900/80 border border-white/15 space-y-1.5 backdrop-blur-xl">
              <div className="flex items-center gap-2 font-bold text-cyber-cyan">
                <Zap className="w-4 h-4 text-cyber-cyan" />
                <span>Blast Radius Predictor</span>
              </div>
              <p className="text-[11px] text-slate-400 font-sans leading-normal">
                Simulates breaking changes before pulling or deploying code.
              </p>
            </div>
          </div>

          {/* System Status Pill */}
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-void-900 border border-white/15 text-xs font-mono text-slate-300">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
            <span>PostgreSQL & Prisma Backend Online on Port 4000</span>
          </div>
        </motion.div>

        {/* Right Auth Card Column */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="lg:col-span-6 w-full max-w-lg mx-auto"
        >
          <Card
            interactive={false}
            className="p-6 sm:p-8 space-y-6 border-2 border-cyber-cyan/40 bg-void-900/95 shadow-neon-glow backdrop-blur-2xl rounded-3xl"
          >
            {/* Top Mode Selector Header */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xl sm:text-2xl font-extrabold font-mono text-white tracking-tight">
                    {isSignUpMode ? 'Create Account' : 'Welcome Back'}
                  </h2>
                  <p className="text-xs text-slate-400 font-sans mt-0.5">
                    {isSignUpMode
                      ? 'Register your developer session for DevMind OS'
                      : 'Sign in to access your AI Developer Workspace'}
                  </p>
                </div>

                <div className="flex items-center p-1 rounded-xl bg-void-950 border border-white/15 font-mono text-xs">
                  <button
                    type="button"
                    onClick={() => setIsSignUpMode(false)}
                    className={`px-3 py-1.5 rounded-lg font-bold transition-all flex items-center gap-1.5 ${
                      !isSignUpMode
                        ? 'bg-cyber-cyan text-void-950 shadow-neon-glow'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    <span>Sign In</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsSignUpMode(true)}
                    className={`px-3 py-1.5 rounded-lg font-bold transition-all flex items-center gap-1.5 ${
                      isSignUpMode
                        ? 'bg-cyber-cyan text-void-950 shadow-neon-glow'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Register</span>
                  </button>
                </div>
              </div>
            </div>

            {/* OAuth Buttons */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleGoogleLogin}
                className="flex items-center justify-center gap-2.5 py-3 px-4 rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-bold text-xs transition-all shadow-md hover:scale-[1.02] active:scale-[0.98]"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                  />
                </svg>
                <span>Google OAuth</span>
              </button>

              <button
                type="button"
                onClick={handleGithubLogin}
                className="flex items-center justify-center gap-2.5 py-3 px-4 rounded-xl bg-void-950 hover:bg-void-850 border border-white/20 text-white font-bold text-xs transition-all shadow-md hover:scale-[1.02] active:scale-[0.98]"
              >
                <svg className="w-4 h-4 fill-current shrink-0 text-white" viewBox="0 0 24 24">
                  <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
                </svg>
                <span>GitHub OAuth</span>
              </button>
            </div>

            {/* Divider */}
            <div className="relative flex items-center justify-center">
              <div className="border-t border-white/15 w-full" />
              <span className="bg-void-900 px-3 text-[10px] font-mono text-slate-400 uppercase shrink-0 font-semibold">
                OR LOGIN WITH CREDENTIALS
              </span>
            </div>

            {/* Form Inputs */}
            <form onSubmit={handleSubmit} className="space-y-4">
              {isSignUpMode && (
                <div>
                  <label className="block text-xs font-semibold text-slate-200 mb-1.5">
                    Developer Name
                  </label>
                  <div className="relative">
                    <Sparkles className="w-4 h-4 text-cyber-cyan absolute left-3.5 top-3.5" />
                    <input
                      type="text"
                      placeholder="Sumit Pandey"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                      className="w-full bg-void-950 border border-white/20 rounded-xl py-3 pl-10 pr-4 text-xs font-sans text-white placeholder-slate-500 focus:border-cyber-cyan focus:outline-none transition-colors"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-200 mb-1.5">
                  Engineering Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    type="email"
                    placeholder="sumitpandey7820@gmail.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="w-full bg-void-950 border border-white/20 rounded-xl py-3 pl-10 pr-4 text-xs font-sans text-white placeholder-slate-500 focus:border-cyber-cyan focus:outline-none transition-colors"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-200 mb-1.5">
                  Master Password
                </label>
                <div className="relative">
                  <LockIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <input
                    type="password"
                    placeholder="••••••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="w-full bg-void-950 border border-white/20 rounded-xl py-3 pl-10 pr-4 text-xs font-sans text-white placeholder-slate-500 focus:border-cyber-cyan focus:outline-none transition-colors"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full py-3.5 rounded-xl bg-cyber-cyan text-void-950 font-mono font-extrabold text-xs hover:bg-cyan-300 transition-all shadow-neon-glow flex items-center justify-center gap-2 uppercase tracking-wider shrink-0"
              >
                <span>{isSignUpMode ? 'Create DevMind OS Session' : 'Sign In to DevMind OS'}</span>
                <ArrowRight className="w-4 h-4 stroke-[2.5]" />
              </button>
            </form>

            {/* Toggle Sign In / Sign Up */}
            <div className="text-center text-xs font-sans text-slate-400 pt-2 border-t border-white/10">
              {isSignUpMode ? (
                <span>
                  Already registered?{' '}
                  <button
                    type="button"
                    onClick={() => setIsSignUpMode(false)}
                    className="text-cyber-cyan font-bold hover:underline"
                  >
                    Sign In here
                  </button>
                </span>
              ) : (
                <span>
                  First time on DevMind OS?{' '}
                  <button
                    type="button"
                    onClick={() => setIsSignUpMode(true)}
                    className="text-cyber-cyan font-bold hover:underline"
                  >
                    Create Account
                  </button>
                </span>
              )}
            </div>

            {/* Security Footer */}
            <div className="text-center text-[11px] text-slate-400 flex items-center justify-center gap-1.5 font-mono">
              <ShieldCheck className="w-3.5 h-3.5 text-cyber-cyan" />
              <span>HTTP-Only Cookie Session & OAuth 2.0 Active</span>
            </div>
          </Card>
        </motion.div>
      </div>
    </div>
  );
};
