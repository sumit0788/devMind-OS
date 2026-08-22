import React, { useState } from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  History,
  Network,
  MessageSquareCode,
  Settings,
  PlusCircle,
  Zap,
} from 'lucide-react';
import { RepoUploadModal } from '../repository/RepoUploadModal';

export const DockSidebar: React.FC = () => {
  const [isUploadOpen, setIsUploadOpen] = useState(false);

  const navItems = [
    { label: 'Overview', path: '/app/overview', icon: LayoutDashboard },
    { label: 'Change Simulator', path: '/app/simulator', icon: Zap },
    { label: 'Architecture', path: '/app/architecture', icon: Network },
    { label: 'AI Chat', path: '/app/ai-chat', icon: MessageSquareCode },
    { label: 'History', path: '/app/history', icon: History },
    { label: 'Settings', path: '/app/settings', icon: Settings },
  ];

  return (
    <>
      <aside className="w-64 bg-void-950 border-r border-white/10 flex flex-col justify-between shrink-0 select-none font-sans">
        <div className="p-4 space-y-5">
          {/* Workspace Brand Logo */}
          <div className="flex items-center gap-3 px-2">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-cyber-cyan to-cyber-indigo flex items-center justify-center text-void-950 font-black font-mono shadow-glow-cyan">
              DM
            </div>
            <div>
              <div className="text-sm font-mono font-extrabold text-white tracking-tight">DevMind OS</div>
              <div className="text-[10px] font-mono text-cyber-cyan">AI DEVELOPER CORE</div>
            </div>
          </div>

          {/* Prominent Sidebar Connect Repository CTA */}
          <button
            type="button"
            onClick={() => setIsUploadOpen(true)}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-cyber-cyan/15 hover:bg-cyber-cyan text-cyber-cyan hover:text-void-950 border border-cyber-cyan/40 hover:border-cyber-cyan font-mono font-bold text-xs transition-all shadow-glow-cyan uppercase tracking-wider group"
          >
            <PlusCircle className="w-4 h-4 text-cyber-cyan group-hover:text-void-950 transition-colors" />
            <span>Connect Repository</span>
          </button>

        {/* Clean Navigation Links */}
        <nav className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-mono transition-all outline-none focus-visible:ring-2 focus-visible:ring-cyber-cyan ${
                    isActive
                      ? 'bg-cyber-cyan/15 text-cyber-cyan font-bold border border-cyber-cyan/30 shadow-glow-cyan'
                      : 'text-slate-400 hover:text-white hover:bg-white/5'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* Footer System Status */}
      <div className="p-4 border-t border-white/10 text-[11px] font-mono text-slate-500 space-y-1">
        <div className="flex items-center justify-between">
          <span>STATUS:</span>
          <span className="text-cyber-emerald font-bold">ONLINE</span>
        </div>
        <div className="text-[10px] text-slate-600">DevMind Engine v2.5.0</div>
      </div>
    </aside>
    <RepoUploadModal isOpen={isUploadOpen} onClose={() => setIsUploadOpen(false)} />
    </>
  );
};
