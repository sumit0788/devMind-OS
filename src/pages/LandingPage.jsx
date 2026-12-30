import { lazy, Suspense, useRef, useState } from 'react';
import { PublicNavbar } from '../components/layout/PublicNavbar';
import { Hero } from '../components/landing/Hero';
import { Features } from '../components/landing/Features';
import { InteractiveDemo } from '../components/landing/InteractiveDemo';
import { Pricing } from '../components/landing/Pricing';
import { Footer } from '../components/landing/Footer';

const BlastUniverse = lazy(() => import('../components/landing/BlastUniverse'));

export const LandingPage = () => {
  const universe = useRef(null);
  const [isLive, setIsLive] = useState(false);
  const [lastBlast, setLastBlast] = useState(null);

  return (
    <div className="min-h-screen bg-void-950 text-slate-100 font-sans relative overflow-x-hidden">
      <Suspense fallback={null}>
        <BlastUniverse ref={universe} onBlast={setLastBlast} onReady={setIsLive} />
      </Suspense>
      <div className="relative z-10">
        <PublicNavbar />
        <main>
          <Hero lastBlast={lastBlast} onBreakFile={isLive ? () => universe.current?.blast() : null} />
          <Features />
          <InteractiveDemo />
          <Pricing />
        </main>
        <Footer />
      </div>
    </div>
  );
};
