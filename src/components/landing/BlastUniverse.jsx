import { useEffect, useImperativeHandle, useRef, useState } from 'react';
import { AmbientCanvas } from '../ui/AmbientCanvas';
import { createBlastScene } from './three/blastScene.js';

/** Ids of the sections at which the graph takes its next shape. */
const SHAPE_SECTIONS = ['features', 'demo', 'stack'];

/**
 * The 3D dependency graph behind the landing page. `ref.current.blast()` changes a random file.
 * Loaded on demand, because three.js is large and no other page needs it.
 */
export default function BlastUniverse({ ref, onBlast, onReady }) {
  const container = useRef(null);
  const label = useRef(null);
  const scene = useRef(null);
  const [unsupported, setUnsupported] = useState(false);

  useImperativeHandle(ref, () => ({ blast: () => scene.current?.blast() }), []);

  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const start = () => {
      scene.current?.dispose();
      scene.current = null;
      try {
        scene.current = createBlastScene({
          container: container.current,
          label: label.current,
          stage: document.querySelector('[data-blast-stage]'),
          sections: SHAPE_SECTIONS.map((id) => document.getElementById(id)).filter(Boolean),
          reducedMotion: motion.matches,
          onBlast,
        });
        onReady(true);
      } catch (error) {
        console.warn('The 3D graph needs WebGL, showing the plain background instead.', error);
        container.current.replaceChildren();
        setUnsupported(true);
        onReady(false);
      }
    };
    start();
    motion.addEventListener('change', start);
    return () => {
      motion.removeEventListener('change', start);
      scene.current?.dispose();
      scene.current = null;
    };
  }, [onBlast, onReady]);

  return (
    <div aria-hidden="true">
      {unsupported && <AmbientCanvas />}
      <div ref={container} className="fixed inset-0 z-0 pointer-events-none" />
      <div
        ref={label}
        className="fixed left-0 top-0 z-[1] pointer-events-none whitespace-nowrap rounded bg-void-950/80 px-2 py-0.5 font-mono text-xs opacity-0 transition-opacity duration-200"
      />
    </div>
  );
}
