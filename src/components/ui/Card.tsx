import React, { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { clsx } from 'clsx';

interface CardProps {
  children: React.ReactNode;
  interactive?: boolean;
  glowColor?: 'cyan' | 'indigo' | 'emerald' | 'rose';
  className?: string;
  onClick?: (e: React.MouseEvent<HTMLDivElement>) => void;
  role?: string;
}

export const Card: React.FC<CardProps> = ({
  children,
  interactive = true,
  glowColor = 'cyan',
  className,
  onClick,
  role,
}) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const [mousePosition, setMousePosition] = useState({ x: 0, y: 0 });
  const [isHovered, setIsHovered] = useState(false);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    setMousePosition({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (interactive && onClick && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      onClick(e as unknown as React.MouseEvent<HTMLDivElement>);
    }
  };

  const glowColors = {
    cyan: 'rgba(56, 189, 248, 0.2)',
    indigo: 'rgba(129, 140, 248, 0.2)',
    emerald: 'rgba(52, 211, 153, 0.2)',
    rose: 'rgba(244, 63, 94, 0.2)',
  };

  return (
    <motion.div
      ref={cardRef}
      role={role || (interactive && onClick ? 'button' : undefined)}
      tabIndex={interactive && onClick ? 0 : undefined}
      onMouseMove={handleMouseMove}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onClick={onClick}
      onKeyDown={handleKeyDown}
      initial={false}
      whileHover={interactive ? { y: -3, scale: 1.005 } : undefined}
      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      className={clsx(
        'relative overflow-hidden rounded-2xl border border-white/10 bg-void-850/60 backdrop-blur-md p-5 text-left outline-none',
        interactive &&
          'hover:border-cyber-cyan/30 focus-visible:ring-2 focus-visible:ring-cyber-cyan/50 focus-visible:ring-offset-2 focus-visible:ring-offset-void-950 transition-all duration-300',
        interactive && onClick && 'cursor-pointer',
        className
      )}
    >
      {/* Interactive Cursor Tracking Radial Glow */}
      {interactive && isHovered && (
        <div
          className="pointer-events-none absolute -inset-px transition-opacity duration-300 opacity-100"
          style={{
            background: `radial-gradient(500px circle at ${mousePosition.x}px ${mousePosition.y}px, ${glowColors[glowColor]}, transparent 70%)`,
          }}
        />
      )}

      {/* Card Content */}
      <div className="relative z-10">{children}</div>
    </motion.div>
  );
};
