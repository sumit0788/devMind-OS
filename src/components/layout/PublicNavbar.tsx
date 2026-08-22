import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../ui/Button';
import { AuthModal } from '../auth/AuthModal';
import { Cpu, Sparkles, Menu, X, Terminal } from 'lucide-react';

export const PublicNavbar: React.FC = () => {
  const navigate = useNavigate();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

  return (
    <>
      <nav className="sticky top-0 z-40 w-full border-b border-white/10 bg-void-950/90 backdrop-blur-xl px-4 sm:px-8 lg:px-12 py-3.5 select-none font-sans">
        <div className="max-w-[1600px] mx-auto flex items-center justify-between">
          {/* Brand Logo */}
          <Link to="/" className="flex items-center gap-3 group outline-none">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyber-cyan text-void-950 font-bold shadow-neon-glow group-hover:scale-105 transition-transform">
              <Cpu className="h-5 w-5 text-void-950" />
            </div>
            <div>
              <span className="text-base font-bold font-mono tracking-tight text-white flex items-center gap-2">
                <span>DevMind OS</span>
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400"></span>
                </span>
              </span>
              <span className="hidden sm:inline-block text-[10px] font-mono text-slate-400">
                AI Developer Intelligence Platform
              </span>
            </div>
          </Link>

          {/* Center Nav Links */}
          <div className="hidden md:flex items-center gap-8 text-xs font-mono font-medium text-slate-300">
            <a href="#features" className="hover:text-cyber-cyan transition-colors">
              Core Pillars
            </a>
            <a href="#demo" className="hover:text-cyber-cyan transition-colors">
              Command Simulator
            </a>
            <a href="#stack" className="hover:text-cyber-cyan transition-colors">
              Tech Matrix
            </a>
          </div>

          {/* Right Action Buttons */}
          <div className="hidden sm:flex items-center gap-3">
            <button
              type="button"
              onClick={() => setIsAuthModalOpen(true)}
              className="text-xs font-mono text-slate-300 hover:text-white px-3 py-2 transition-colors rounded-lg flex items-center gap-1.5"
            >
              <Terminal className="w-3.5 h-3.5 text-cyber-cyan" />
              <span>Sign In</span>
            </button>

            <Button
              variant="primary"
              size="sm"
              onClick={() => navigate('/app/overview')}
              rightIcon={<Sparkles className="w-3.5 h-3.5 text-void-950" />}
              className="bg-cyber-cyan text-void-950 font-mono font-bold text-xs shadow-neon-glow"
            >
              Launch DevMind Workspace
            </Button>
          </div>

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setIsMobileMenuOpen((prev) => !prev)}
            className="sm:hidden rounded-lg p-2 text-slate-400 hover:text-white hover:bg-white/10"
            aria-label="Toggle Mobile Menu"
          >
            {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>

        {/* Mobile Drawer Menu */}
        {isMobileMenuOpen && (
          <div className="sm:hidden border-t border-white/10 mt-3 pt-3 pb-2 space-y-3 font-mono text-xs">
            <a
              href="#features"
              onClick={() => setIsMobileMenuOpen(false)}
              className="block text-slate-300 hover:text-cyber-cyan px-2 py-1"
            >
              Core Pillars
            </a>
            <a
              href="#demo"
              onClick={() => setIsMobileMenuOpen(false)}
              className="block text-slate-300 hover:text-cyber-cyan px-2 py-1"
            >
              Command Simulator
            </a>
            <a
              href="#stack"
              onClick={() => setIsMobileMenuOpen(false)}
              className="block text-slate-300 hover:text-cyber-cyan px-2 py-1"
            >
              Tech Matrix
            </a>
            <div className="pt-2 border-t border-white/10 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  setIsAuthModalOpen(true);
                }}
                className="text-left text-slate-300 hover:text-white px-2 py-1"
              >
                Sign In
              </button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  navigate('/app/overview');
                }}
                className="w-full justify-center bg-cyber-cyan text-void-950 font-bold"
              >
                Launch DevMind Workspace
              </Button>
            </div>
          </div>
        )}
      </nav>

      <AuthModal isOpen={isAuthModalOpen} onClose={() => setIsAuthModalOpen(false)} />
    </>
  );
};
