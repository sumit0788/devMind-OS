import React from 'react';
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { X, Mail, Terminal, ArrowRight, ShieldCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { BACKEND_URL } from '../../config/apiConfig';

export interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({ isOpen, onClose }) => {
  const navigate = useNavigate();

  if (!isOpen) return null;

  const handleGoogleLogin = () => {
    window.location.href = `${BACKEND_URL}/auth/google`;
  };

  const handleGithubLogin = () => {
    window.location.href = `${BACKEND_URL}/auth/github`;
  };

  const goTo = (path: string) => {
    onClose();
    navigate(path);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-void-950/85 backdrop-blur-xl select-none font-sans">
      <Card
        interactive={false}
        className="w-full max-w-md p-6 space-y-6 border-cyber-cyan/50 shadow-2xl bg-void-900/95 relative overflow-hidden"
      >
        {/* Glow Ambient Top Bar */}
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-cyber-cyan via-cyber-indigo to-cyber-emerald shadow-glow-cyan" />

        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="text-center space-y-2 pt-2">
          <div className="inline-flex items-center gap-2">
            <Badge variant="healthy" size="sm">
              <ShieldCheck className="w-3.5 h-3.5 mr-1 inline" /> SECURE OAUTH 2.0
            </Badge>
          </div>
          <h2 className="text-2xl font-extrabold font-mono text-white tracking-tight">
            Sign In to <span className="cyber-gradient-text">DevMind OS</span>
          </h2>
          <p className="text-xs text-slate-400 max-w-xs mx-auto leading-relaxed font-sans">
            AI Operating System & Developer Workspace for Software Engineers.
          </p>
        </div>

        {/* OAuth Action Buttons */}
        <div className="space-y-3 pt-2">
          {/* Continue with Google */}
          <button
            type="button"
            onClick={handleGoogleLogin}
            className="w-full flex items-center justify-center gap-3 py-3 px-4 rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-semibold text-xs transition-all shadow-md hover:scale-[1.01] active:scale-[0.99] focus-visible:ring-2 focus-visible:ring-cyber-cyan outline-none"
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
            <span>Continue with Google</span>
          </button>

          {/* Continue with GitHub */}
          <button
            type="button"
            onClick={handleGithubLogin}
            className="w-full flex items-center justify-center gap-3 py-3 px-4 rounded-xl bg-void-950 hover:bg-void-850 border border-white/20 text-white font-semibold text-xs transition-all shadow-md hover:scale-[1.01] active:scale-[0.99] focus-visible:ring-2 focus-visible:ring-cyber-cyan outline-none"
          >
            <svg className="w-4 h-4 fill-current shrink-0 text-white" viewBox="0 0 24 24">
              <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
            </svg>
            <span>Continue with GitHub</span>
          </button>

          {/* Continue with email and password */}
          <button
            type="button"
            onClick={() => goTo('/login')}
            className="w-full flex items-center justify-center gap-3 py-3 px-4 rounded-xl bg-void-950 hover:bg-void-850 border border-white/20 text-white font-semibold text-xs transition-all shadow-md hover:scale-[1.01] active:scale-[0.99] focus-visible:ring-2 focus-visible:ring-cyber-cyan outline-none"
          >
            <Mail className="w-4 h-4 shrink-0" />
            <span>Continue with Email</span>
          </button>

          {/* Divider */}
          <div className="relative py-2">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-white/10" />
            </div>
            <div className="relative flex justify-center text-[10px] uppercase font-mono">
              <span className="bg-void-900 px-2 text-slate-500">Or look around first</span>
            </div>
          </div>

          {/* Without an account */}
          <button
            type="button"
            onClick={() => goTo('/app/overview')}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-cyber-cyan/10 hover:bg-cyber-cyan/20 border border-cyber-cyan/30 text-cyber-cyan font-mono text-xs font-bold transition-all focus-visible:ring-2 focus-visible:ring-cyber-cyan outline-none"
          >
            <Terminal className="w-3.5 h-3.5" />
            <span>Continue Without an Account</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Footer Note */}
        <div className="pt-2 text-center text-[11px] text-slate-500 font-mono">
          <span>Protected with HTTP-Only Cookie Session Security</span>
        </div>
      </Card>
    </div>
  );
};
