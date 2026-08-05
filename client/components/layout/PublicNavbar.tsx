import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../ui/Button';
import { Cpu, Sparkles, Menu, X } from 'lucide-react';

export const PublicNavbar: React.FC = () => {
  const navigate = useNavigate();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  return (
    <nav className="sticky top-0 z-40 w-full border-b border-white/10 bg-void-950/80 backdrop-blur-xl px-4 sm:px-6 py-4 select-none">
      <div className="max-w-7xl mx-auto flex items-center justify-between">
        {/* Brand Logo */}
        <Link to="/" className="flex items-center gap-3 group focus-visible:ring-2 focus-visible:ring-cyber-cyan outline-none rounded-lg">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-cyber-cyan to-cyber-indigo shadow-glow-cyan group-hover:scale-105 transition-transform">
            <Cpu className="h-5 w-5 text-void-950" />
          </div>
          <div>
            <span className="text-base font-bold font-mono tracking-tight text-white">
              DevMind OS
            </span>
            <span className="hidden sm:inline-block ml-2 text-[10px] font-mono text-cyber-cyan bg-cyber-cyan/10 px-2 py-0.5 rounded border border-cyber-cyan/20">
              v2.4 STABLE
            </span>
          </div>
        </Link>

        {/* Center Links (Desktop) */}
        <div className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-300 font-sans">
          <a href="#features" className="hover:text-cyber-cyan transition-colors">
            Architecture
          </a>
          <a href="#demo" className="hover:text-cyber-cyan transition-colors">
            Interactive Teaser
          </a>
          <a href="#pricing" className="hover:text-cyber-cyan transition-colors">
            Pricing
          </a>
        </div>

        {/* Right CTA (Desktop) */}
        <div className="hidden sm:flex items-center gap-3">
          <Link
            to="/login"
            className="text-xs font-semibold text-slate-300 hover:text-white px-3 py-2 transition-colors rounded-lg focus-visible:ring-2 focus-visible:ring-cyber-cyan outline-none"
          >
            Sign In
          </Link>
          <Button
            variant="primary"
            size="sm"
            onClick={() => navigate('/app/overview')}
            rightIcon={<Sparkles className="w-3.5 h-3.5" />}
          >
            Launch OS Workspace
          </Button>
        </div>

        {/* Mobile Hamburger Toggle */}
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
        <div className="sm:hidden border-t border-white/10 mt-4 pt-4 pb-2 space-y-3 font-sans">
          <a
            href="#features"
            onClick={() => setIsMobileMenuOpen(false)}
            className="block text-sm text-slate-300 hover:text-cyber-cyan px-2 py-1"
          >
            Architecture
          </a>
          <a
            href="#demo"
            onClick={() => setIsMobileMenuOpen(false)}
            className="block text-sm text-slate-300 hover:text-cyber-cyan px-2 py-1"
          >
            Interactive Teaser
          </a>
          <a
            href="#pricing"
            onClick={() => setIsMobileMenuOpen(false)}
            className="block text-sm text-slate-300 hover:text-cyber-cyan px-2 py-1"
          >
            Pricing
          </a>
          <div className="pt-2 border-t border-white/10 flex flex-col gap-2">
            <Link
              to="/login"
              onClick={() => setIsMobileMenuOpen(false)}
              className="text-center text-xs font-semibold text-slate-300 py-2 border border-white/10 rounded-xl"
            >
              Sign In
            </Link>
            <Button
              variant="primary"
              size="sm"
              className="w-full justify-center"
              onClick={() => {
                setIsMobileMenuOpen(false);
                navigate('/app/overview');
              }}
              rightIcon={<Sparkles className="w-3.5 h-3.5" />}
            >
              Launch OS Workspace
            </Button>
          </div>
        </div>
      )}
    </nav>
  );
};
