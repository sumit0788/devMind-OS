import React from 'react';
import { NavLink } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useOSTheme } from '../../context/ThemeContext';
import {
  LayoutDashboard,
  FolderGit2,
  Users,
  GitBranch,
  Layers,
  Home,
  LogIn,
  UserPlus,
  Cpu,
  ChevronLeft,
  ChevronRight,
  Shield,
  X,
  Code2,
  Brain,
} from 'lucide-react';
import { clsx } from 'clsx';

export const DockSidebar: React.FC = () => {
  const { isSidebarCollapsed, toggleSidebar } = useOSTheme();

  const mainNavItems = [
    { label: 'Overview', path: '/app/overview', icon: LayoutDashboard, badge: 'Live' },
    { label: 'AI Knowledge Engine', path: '/app/ai-engine', icon: Brain, badge: 'v4' },
    { label: 'Code Intelligence', path: '/app/code-intelligence', icon: Code2, badge: 'AST' },
    { label: 'Projects', path: '/app/projects', icon: FolderGit2, badge: '3' },
    { label: 'Team & Orgs', path: '/app/team', icon: Users, badge: '5' },
    { label: 'Repository & Git', path: '/app/repository', icon: GitBranch },
    { label: 'Workspace', path: '/app/workspace/settings', icon: Layers },
  ];

  const secondaryNavItems = [
    { label: 'Landing Page', path: '/', icon: Home },
    { label: 'Sign In', path: '/login', icon: LogIn },
    { label: 'Register', path: '/signup', icon: UserPlus },
  ];

  return (
    <>
      {/* Sidebar Desktop Component */}
      <motion.aside
        animate={{ width: isSidebarCollapsed ? 64 : 240 }}
        transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
        className="hidden md:flex relative z-20 flex-col h-[calc(100vh-3.5rem)] border-r border-white/10 bg-void-950/90 backdrop-blur-xl select-none shrink-0"
      >
        {/* OS Brand Icon */}
        <div className="flex items-center gap-3 p-4 border-b border-white/10">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-cyber-cyan to-cyber-indigo shadow-glow-cyan shrink-0">
            <Cpu className="h-5 w-5 text-void-950" />
          </div>
          {!isSidebarCollapsed && (
            <div className="overflow-hidden">
              <h1 className="text-sm font-bold tracking-tight text-white font-mono">
                DevMind OS
              </h1>
              <p className="text-[10px] text-cyber-cyan font-mono uppercase tracking-wider">
                System v2.4.0
              </p>
            </div>
          )}
        </div>

        {/* Navigation Sections */}
        <div className="flex-1 overflow-y-auto px-2 py-4 space-y-6">
          {/* Main Workspaces */}
          <div>
            {!isSidebarCollapsed && (
              <div className="px-3 mb-2 text-[10px] font-mono uppercase tracking-wider text-slate-500">
                Core OS Modules
              </div>
            )}
            <div className="space-y-1">
              {mainNavItems.map((item) => (
                <NavLink
                  key={item.path}
                  to={item.path}
                  className={({ isActive }) =>
                    clsx(
                      'group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-medium transition-all duration-200 outline-none focus-visible:ring-2 focus-visible:ring-cyber-cyan',
                      isActive
                        ? 'bg-gradient-to-r from-cyber-cyan/20 to-cyber-indigo/10 text-white border border-cyber-cyan/30 shadow-glow-cyan'
                        : 'text-slate-400 hover:text-slate-100 hover:bg-white/5 border border-transparent'
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      <item.icon
                        className={clsx(
                          'h-4 w-4 shrink-0 transition-transform group-hover:scale-110',
                          isActive ? 'text-cyber-cyan' : 'text-slate-400'
                        )}
                      />
                      {!isSidebarCollapsed && (
                        <span className="truncate flex-1 font-mono">{item.label}</span>
                      )}
                      {!isSidebarCollapsed && item.badge && (
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-cyber-cyan/10 text-cyber-cyan border border-cyber-cyan/20">
                          {item.badge}
                        </span>
                      )}
                      {/* Active Cyan Dot Indicator */}
                      {isActive && (
                        <motion.div
                          layoutId="activeDockDot"
                          className="absolute left-1 w-1.5 h-1.5 rounded-full bg-cyber-cyan shadow-glow-cyan"
                        />
                      )}
                    </>
                  )}
                </NavLink>
              ))}
            </div>
          </div>

          {/* Quick Shortcuts */}
          <div>
            {!isSidebarCollapsed && (
              <div className="px-3 mb-2 text-[10px] font-mono uppercase tracking-wider text-slate-500">
                Quick Shortcuts
              </div>
            )}
            <div className="space-y-1">
              {secondaryNavItems.map((item) => (
                <NavLink
                  key={item.path}
                  to={item.path}
                  className={({ isActive }) =>
                    clsx(
                      'group relative flex items-center gap-3 rounded-xl px-3 py-2 text-xs font-medium transition-all duration-200 outline-none focus-visible:ring-2 focus-visible:ring-cyber-cyan',
                      isActive
                        ? 'bg-white/10 text-white'
                        : 'text-slate-500 hover:text-slate-300 hover:bg-white/5'
                    )
                  }
                >
                  <item.icon className="h-4 w-4 shrink-0 text-slate-500" />
                  {!isSidebarCollapsed && (
                    <span className="truncate flex-1 font-mono">{item.label}</span>
                  )}
                </NavLink>
              ))}
            </div>
          </div>
        </div>

        {/* Collapse Toggle Footer */}
        <div className="p-3 border-t border-white/10 flex items-center justify-between">
          {!isSidebarCollapsed && (
            <div className="flex items-center gap-2 text-[11px] text-slate-400 font-mono">
              <Shield className="w-3.5 h-3.5 text-cyber-emerald" />
              <span>Encrypted Shell</span>
            </div>
          )}
          <button
            type="button"
            onClick={toggleSidebar}
            className="rounded-lg p-1.5 text-slate-400 hover:text-white hover:bg-white/10 transition-colors mx-auto focus-visible:ring-2 focus-visible:ring-cyber-cyan outline-none"
            aria-label={isSidebarCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
          >
            {isSidebarCollapsed ? (
              <ChevronRight className="w-4 h-4" />
            ) : (
              <ChevronLeft className="w-4 h-4" />
            )}
          </button>
        </div>
      </motion.aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {!isSidebarCollapsed && (
          <div className="md:hidden fixed inset-0 z-40 flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={toggleSidebar}
              className="fixed inset-0 bg-void-950/80 backdrop-blur-md"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className="relative z-50 w-64 h-full bg-void-950 border-r border-white/15 p-4 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between pb-4 border-b border-white/10 mb-4">
                  <div className="flex items-center gap-2">
                    <Cpu className="w-5 h-5 text-cyber-cyan" />
                    <span className="font-bold text-white font-mono">DevMind OS</span>
                  </div>
                  <button
                    type="button"
                    onClick={toggleSidebar}
                    className="p-1 rounded-lg text-slate-400 hover:text-white"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="space-y-1">
                  {mainNavItems.map((item) => (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      onClick={toggleSidebar}
                      className={({ isActive }) =>
                        clsx(
                          'flex items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-mono font-medium transition-all',
                          isActive
                            ? 'bg-cyber-cyan/20 text-cyber-cyan border border-cyber-cyan/30 font-bold'
                            : 'text-slate-400 hover:text-white'
                        )
                      }
                    >
                      <item.icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </NavLink>
                  ))}
                </div>
              </div>

              <div className="pt-4 border-t border-white/10 text-xs font-mono text-slate-500">
                SYSTEM OPERATIONAL v2.4
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
