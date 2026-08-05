import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useOSTheme } from '../../context/ThemeContext';
import { RepoUploadModal } from '../repository/RepoUploadModal';
import {
  Search,
  Command,
  Bell,
  Sparkles,
  ChevronDown,
  LogOut,
  HelpCircle,
  Menu,
  Download,
} from 'lucide-react';
import { Badge } from '../ui/Badge';
import { useNavigate } from 'react-router-dom';

export const Header: React.FC = () => {
  const { user, currentWorkspace, workspaces, switchWorkspace, logout } = useAuth();
  const { toggleCommandK, setIsOnboardingOpen, toggleSidebar } = useOSTheme();
  const [isWorkspaceMenuOpen, setIsWorkspaceMenuOpen] = useState(false);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const navigate = useNavigate();

  // Close popovers on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsWorkspaceMenuOpen(false);
        setIsProfileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <>
      <header className="sticky top-0 z-30 flex h-14 w-full items-center justify-between border-b border-white/10 bg-void-950/80 px-4 backdrop-blur-xl select-none">
        {/* Left: Mobile Drawer Trigger + Workspace Selector */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={toggleSidebar}
            className="md:hidden rounded-lg p-1.5 text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
            aria-label="Toggle Navigation Drawer"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setIsWorkspaceMenuOpen((prev) => !prev)}
              aria-expanded={isWorkspaceMenuOpen}
              aria-haspopup="true"
              className="flex items-center gap-2 rounded-lg border border-white/10 bg-void-900/90 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-cyber-cyan/40 hover:bg-void-850 transition-all focus-visible:ring-2 focus-visible:ring-cyber-cyan outline-none"
            >
              <div className="w-2 h-2 rounded-full bg-cyber-cyan shadow-glow-cyan" />
              <span className="font-mono max-w-[120px] sm:max-w-none truncate">{currentWorkspace.name}</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            </button>

            {/* Workspace Dropdown */}
            {isWorkspaceMenuOpen && (
              <div className="absolute left-0 mt-2 w-64 rounded-xl border border-white/15 bg-void-850 p-2 shadow-2xl backdrop-blur-2xl z-50 animate-in fade-in zoom-in-95 duration-150">
                <div className="px-2 py-1 text-[10px] font-mono uppercase text-slate-400 border-b border-white/5 mb-1">
                  Active Workspaces
                </div>
                {workspaces.map((ws) => (
                  <button
                    type="button"
                    key={ws.id}
                    onClick={() => {
                      switchWorkspace(ws.id);
                      setIsWorkspaceMenuOpen(false);
                    }}
                    className={`w-full flex items-center justify-between p-2 rounded-lg text-xs font-medium text-left transition-colors ${
                      ws.id === currentWorkspace.id
                        ? 'bg-cyber-cyan/20 text-cyber-cyan border border-cyber-cyan/30'
                        : 'text-slate-300 hover:bg-white/5'
                    }`}
                  >
                    <div>
                      <div className="font-semibold">{ws.name}</div>
                      <div className="text-[10px] text-slate-500 font-mono">{ws.region}</div>
                    </div>
                    <Badge size="sm" variant={ws.status === 'active' ? 'healthy' : 'active'}>
                      {ws.plan}
                    </Badge>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Upload Repo Trigger */}
          <button
            type="button"
            onClick={() => setIsUploadModalOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyber-cyan/20 text-cyber-cyan border border-cyber-cyan/40 hover:bg-cyber-cyan/30 transition-all text-xs font-mono font-semibold"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Upload GitHub Repo</span>
          </button>
        </div>

        {/* Center: Spotlight Search Trigger */}
        <button
          type="button"
          onClick={toggleCommandK}
          className="flex items-center gap-3 rounded-full border border-white/10 bg-void-900/80 px-3 sm:px-4 py-1.5 text-xs text-slate-400 hover:border-cyber-cyan/40 hover:text-slate-200 transition-all w-auto sm:w-64 justify-between group focus-visible:ring-2 focus-visible:ring-cyber-cyan outline-none"
        >
          <div className="flex items-center gap-2">
            <Search className="w-3.5 h-3.5 text-cyber-cyan group-hover:scale-110 transition-transform" />
            <span className="hidden sm:inline-block">Spotlight Search...</span>
          </div>
          <div className="flex items-center gap-1 text-[10px] font-mono bg-void-850 px-1.5 py-0.5 rounded border border-white/10 text-slate-400">
            <Command className="w-3 h-3" />
            <span>K</span>
          </div>
        </button>

        {/* Right: Actions, Notifications & Profile */}
        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={() => setIsOnboardingOpen(true)}
            className="rounded-lg p-1.5 text-slate-400 hover:text-cyber-cyan hover:bg-white/5 transition-colors focus-visible:ring-2 focus-visible:ring-cyber-cyan outline-none"
            title="DevMind OS Orientation"
          >
            <HelpCircle className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={toggleCommandK}
            className="relative rounded-lg p-1.5 text-slate-400 hover:text-white hover:bg-white/5 transition-colors focus-visible:ring-2 focus-visible:ring-cyber-cyan outline-none"
            title="Notifications"
          >
            <Bell className="w-4 h-4" />
            <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-cyber-cyan animate-ping" />
          </button>

          {/* User Profile */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setIsProfileMenuOpen((prev) => !prev)}
              aria-expanded={isProfileMenuOpen}
              aria-haspopup="true"
              className="flex items-center gap-2 rounded-lg border border-white/10 bg-void-900 p-1 pr-2 hover:border-cyber-cyan/40 transition-all focus-visible:ring-2 focus-visible:ring-cyber-cyan outline-none"
            >
              <img
                src={user?.avatar}
                alt={user?.name}
                className="w-7 h-7 rounded-md object-cover border border-white/10"
              />
              <div className="hidden md:block text-left">
                <div className="text-xs font-semibold text-slate-200 leading-tight">
                  {user?.name}
                </div>
                <div className="text-[10px] text-slate-400 font-mono leading-tight">
                  {user?.role}
                </div>
              </div>
            </button>

            {/* Profile Popover */}
            {isProfileMenuOpen && (
              <div className="absolute right-0 mt-2 w-56 rounded-xl border border-white/15 bg-void-850 p-2 shadow-2xl backdrop-blur-2xl z-50 animate-in fade-in zoom-in-95 duration-150">
                <div className="px-3 py-2 border-b border-white/10 mb-1">
                  <div className="text-xs font-semibold text-white">{user?.name}</div>
                  <div className="text-[10px] text-slate-400 font-mono">{user?.email}</div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setIsOnboardingOpen(true);
                    setIsProfileMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-300 hover:bg-white/5 rounded-lg transition-colors"
                >
                  <Sparkles className="w-4 h-4 text-cyber-cyan" />
                  <span>OS Orientation Tour</span>
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-cyber-rose hover:bg-cyber-rose/10 rounded-lg transition-colors mt-1"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Lock / Sign Out</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Real Repository Upload Modal */}
      <RepoUploadModal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
      />
    </>
  );
};
