import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, Command, CornerDownLeft, Sparkles, Terminal } from 'lucide-react';
import { useOSTheme } from '../../context/ThemeContext';
import { commandItems } from '../../data/mockData';
import { useNavigate } from 'react-router-dom';
import { EmptyState } from './EmptyState';

export const CommandKModal: React.FC = () => {
  const { isCommandKOpen, setIsCommandKOpen } = useOSTheme();
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const navigate = useNavigate();

  const filteredCommands = commandItems.filter(
    (cmd) =>
      cmd.title.toLowerCase().includes(query.toLowerCase()) ||
      cmd.description.toLowerCase().includes(query.toLowerCase()) ||
      cmd.category.toLowerCase().includes(query.toLowerCase())
  );

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  const handleSelect = (index: number) => {
    const cmd = filteredCommands[index];
    if (!cmd) return;

    if (cmd.path) {
      navigate(cmd.path);
    }
    setIsCommandKOpen(false);
    setQuery('');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % Math.max(1, filteredCommands.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + filteredCommands.length) % Math.max(1, filteredCommands.length));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      handleSelect(selectedIndex);
    }
  };

  return (
    <AnimatePresence>
      {isCommandKOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Spotlight Command Palette"
          className="fixed inset-0 z-50 flex items-start justify-center pt-16 md:pt-20 px-4"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsCommandKOpen(false)}
            className="fixed inset-0 bg-void-950/85 backdrop-blur-md"
          />

          {/* Command Window */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -10 }}
            transition={{ duration: 0.15, ease: 'easeOut' }}
            className="relative w-full max-w-2xl overflow-hidden rounded-2xl border border-white/15 bg-void-850/95 shadow-2xl backdrop-blur-2xl z-10"
          >
            {/* Search Bar Input */}
            <div className="flex items-center px-4 py-3.5 border-b border-white/10 gap-3">
              <Search className="w-5 h-5 text-cyber-cyan animate-pulse shrink-0" />
              <input
                type="text"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Search commands, pages, or system modules..."
                className="w-full bg-transparent text-slate-100 placeholder-slate-500 text-sm font-sans font-medium outline-none"
              />
              <div className="flex items-center gap-1 text-[10px] font-mono text-slate-400 bg-void-900 border border-white/10 px-2 py-1 rounded-md shrink-0">
                <Command className="w-3 h-3" />
                <span>K</span>
              </div>
            </div>

            {/* Command Results List */}
            <div className="max-h-96 overflow-y-auto p-2 space-y-1">
              {filteredCommands.length > 0 ? (
                filteredCommands.map((cmd, idx) => {
                  const isSelected = idx === selectedIndex;
                  return (
                    <div
                      key={cmd.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => handleSelect(idx)}
                      onMouseEnter={() => setSelectedIndex(idx)}
                      className={`flex items-center justify-between p-3 rounded-xl cursor-pointer transition-all duration-150 outline-none ${
                        isSelected
                          ? 'bg-gradient-to-r from-cyber-cyan/20 to-cyber-indigo/10 border border-cyber-cyan/30 text-white shadow-glow-cyan'
                          : 'text-slate-300 hover:bg-white/5 border border-transparent'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`p-2 rounded-lg ${
                            isSelected ? 'bg-cyber-cyan/20 text-cyber-cyan' : 'bg-void-900 text-slate-400'
                          }`}
                        >
                          <Terminal className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="text-sm font-medium flex items-center gap-2 font-mono">
                            <span>{cmd.title}</span>
                            <span className="text-[10px] uppercase text-slate-400 bg-void-900 px-1.5 py-0.5 rounded border border-white/5 font-sans">
                              {cmd.category}
                            </span>
                          </div>
                          <p className="text-xs text-slate-400 mt-0.5 font-sans">{cmd.description}</p>
                        </div>
                      </div>

                      {cmd.shortcut && (
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono text-slate-400 bg-void-900 border border-white/10 px-2 py-1 rounded">
                            {cmd.shortcut}
                          </span>
                          {isSelected && <CornerDownLeft className="w-4 h-4 text-cyber-cyan animate-bounce" />}
                        </div>
                      )}
                    </div>
                  );
                })
              ) : (
                <EmptyState
                  title="No matching commands found"
                  description={`No system actions found for "${query}". Try searching for "Overview", "Sign Out", or "System".`}
                  className="my-4 border-none bg-transparent"
                />
              )}
            </div>

            {/* Footer Legend */}
            <div className="flex items-center justify-between px-4 py-2.5 bg-void-900/80 border-t border-white/10 text-[11px] text-slate-500 font-mono">
              <div className="flex items-center gap-3">
                <span className="flex items-center gap-1">
                  <kbd className="bg-void-800 px-1.5 py-0.5 rounded border border-white/10">↑↓</kbd> Navigate
                </span>
                <span className="flex items-center gap-1">
                  <kbd className="bg-void-800 px-1.5 py-0.5 rounded border border-white/10">↵</kbd> Select
                </span>
                <span className="flex items-center gap-1">
                  <kbd className="bg-void-800 px-1.5 py-0.5 rounded border border-white/10">ESC</kbd> Close
                </span>
              </div>
              <div className="text-cyber-cyan flex items-center gap-1 font-medium">
                <Sparkles className="w-3 h-3" />
                <span>DevMind OS Spotlight</span>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
