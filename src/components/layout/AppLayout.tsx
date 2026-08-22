import React from 'react';
import { Outlet } from 'react-router-dom';
import { Header } from './Header';
import { DockSidebar } from './DockSidebar';
import { AmbientCanvas } from '../ui/AmbientCanvas';
import { CommandKModal } from '../ui/CommandKModal';
import { OnboardingModal } from '../ui/OnboardingModal';
import { motion } from 'framer-motion';

export const AppLayout: React.FC = () => {
  return (
    <div className="relative min-h-screen bg-void-950 text-slate-100 flex flex-col font-sans overflow-x-hidden select-none">
      {/* Background Floating Canvas & Particles */}
      <AmbientCanvas />

      {/* Top Application Navbar */}
      <Header />

      {/* Main OS Body: Sidebar + Dynamic Workspace View */}
      <div className="flex flex-1 relative z-10 overflow-hidden">
        <DockSidebar />

        <main className="flex-1 overflow-y-auto p-6 md:p-8">
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
            className="max-w-7xl mx-auto space-y-8"
          >
            <Outlet />
          </motion.div>
        </main>
      </div>

      {/* Global Modals */}
      <CommandKModal />
      <OnboardingModal />
    </div>
  );
};
