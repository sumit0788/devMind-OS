import React from 'react';
import { Cpu } from 'lucide-react';
import { Link } from 'react-router-dom';

export const Footer: React.FC = () => {
  return (
    <footer className="border-t border-white/10 bg-void-950 py-12 px-6 text-slate-400 font-sans text-xs">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
        {/* Brand info */}
        <div className="flex items-center gap-3">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-cyber-cyan/20 text-cyber-cyan border border-cyber-cyan/30">
            <Cpu className="h-4 w-4" />
          </div>
          <div>
            <span className="font-mono font-bold text-white">DevMind OS</span>
            <span className="ml-2 font-mono text-[10px] text-slate-500">
              © 2026 DevMind Technologies, Inc. All rights reserved.
            </span>
          </div>
        </div>

        {/* Live OS Telemetry Ticker */}
        <div className="flex items-center gap-4 font-mono text-[11px]">
          <span className="flex items-center gap-1.5 text-cyber-emerald">
            <span className="w-2 h-2 rounded-full bg-cyber-emerald animate-ping" />
            OPERATIONAL • 12ms
          </span>
          <span className="text-slate-600">|</span>
          <span className="text-slate-400">BUILD v2.4.0-STABLE</span>
        </div>

        {/* Links */}
        <div className="flex items-center gap-6">
          <Link to="/app/overview" className="hover:text-white transition-colors">
            Workspace Shell
          </Link>
          <Link to="/login" className="hover:text-white transition-colors">
            Sign In
          </Link>
          <Link to="/signup" className="hover:text-white transition-colors">
            Register
          </Link>
        </div>
      </div>
    </footer>
  );
};
