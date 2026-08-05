import React from 'react';
import { clsx } from 'clsx';

interface BadgeProps {
  children: React.ReactNode;
  variant?: 'healthy' | 'warning' | 'error' | 'neutral' | 'active';
  size?: 'sm' | 'md';
  pulse?: boolean;
  className?: string;
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  variant = 'neutral',
  size = 'md',
  pulse = true,
  className,
}) => {
  const variantStyles = {
    healthy: 'bg-cyber-emerald/10 text-cyber-emerald border-cyber-emerald/30',
    warning: 'bg-cyber-amber/10 text-cyber-amber border-cyber-amber/30',
    error: 'bg-cyber-rose/10 text-cyber-rose border-cyber-rose/30',
    active: 'bg-cyber-cyan/10 text-cyber-cyan border-cyber-cyan/30',
    neutral: 'bg-slate-800/60 text-slate-300 border-white/10',
  };

  const pulseColors = {
    healthy: 'bg-cyber-emerald',
    warning: 'bg-cyber-amber',
    error: 'bg-cyber-rose',
    active: 'bg-cyber-cyan',
    neutral: 'bg-slate-400',
  };

  const sizes = {
    sm: 'text-[10px] px-2 py-0.5 gap-1 font-medium',
    md: 'text-xs px-2.5 py-1 gap-1.5 font-medium',
  };

  return (
    <span
      className={clsx(
        'inline-flex items-center rounded-full border backdrop-blur-sm select-none',
        variantStyles[variant],
        sizes[size],
        className
      )}
    >
      {pulse && (
        <span className="relative flex h-1.5 w-1.5">
          <span
            className={clsx(
              'animate-ping absolute inline-flex h-full w-full rounded-full opacity-75',
              pulseColors[variant]
            )}
          />
          <span
            className={clsx(
              'relative inline-flex rounded-full h-1.5 w-1.5',
              pulseColors[variant]
            )}
          />
        </span>
      )}
      <span>{children}</span>
    </span>
  );
};
