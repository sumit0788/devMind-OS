import React from 'react';
import { PublicNavbar } from '../components/layout/PublicNavbar';
import { Hero } from '../components/landing/Hero';
import { Features } from '../components/landing/Features';
import { InteractiveDemo } from '../components/landing/InteractiveDemo';
import { Pricing } from '../components/landing/Pricing';
import { Footer } from '../components/landing/Footer';
import { AmbientCanvas } from '../components/ui/AmbientCanvas';

export const LandingPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-void-950 text-slate-100 font-sans relative overflow-x-hidden">
      <AmbientCanvas />
      <div className="relative z-10">
        <PublicNavbar />
        <main>
          <Hero />
          <Features />
          <InteractiveDemo />
          <Pricing />
        </main>
        <Footer />
      </div>
    </div>
  );
};
