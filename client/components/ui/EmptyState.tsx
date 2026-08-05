import React from 'react';
import { Sparkles } from 'lucide-react';
import { Button } from './Button';

interface EmptyStateProps {
  icon?: React.ElementType;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon: Icon = Sparkles,
  title,
  description,
  actionLabel,
  onAction,
  className = '',
}) => {
  return (
    <div
      role="status"
      className={`flex flex-col items-center justify-center p-8 text-center rounded-2xl border border-white/10 bg-void-900/60 backdrop-blur-md space-y-4 ${className}`}
    >
      <div className="w-12 h-12 rounded-xl bg-cyber-indigo/10 border border-cyber-indigo/20 flex items-center justify-center text-cyber-indigo shadow-glow-indigo">
        <Icon className="w-6 h-6 animate-pulse" />
      </div>

      <div className="space-y-1 max-w-sm">
        <h4 className="text-base font-bold text-white font-mono tracking-tight">{title}</h4>
        <p className="text-xs text-slate-400 leading-relaxed font-sans">{description}</p>
      </div>

      {actionLabel && onAction && (
        <Button variant="secondary" size="sm" onClick={onAction} className="mt-2">
          {actionLabel}
        </Button>
      )}
    </div>
  );
};
