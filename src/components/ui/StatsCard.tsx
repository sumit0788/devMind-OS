import React from 'react';
import { Card } from './Card';
import type { SystemMetric } from '../../types';
import { TrendingUp, TrendingDown } from 'lucide-react';
import { clsx } from 'clsx';
import { Badge } from './Badge';

export interface StatsCardProps {
  title?: string;
  label?: string;
  value: string;
  change?: string;
  isPositive?: boolean;
  badgeText?: string;
  badgeVariant?: 'healthy' | 'warning' | 'error' | 'neutral' | 'active';
  icon?: React.ElementType;
  metric?: SystemMetric;
}

export const StatsCard: React.FC<StatsCardProps> = ({
  title,
  label,
  value,
  change,
  isPositive = true,
  badgeText,
  badgeVariant = 'healthy',
  icon: Icon,
  metric,
}) => {
  const displayLabel = title || label || metric?.label || '';
  const displayValue = value || metric?.value || '';
  const displayChange = change || metric?.change || '';
  const displayPositive = isPositive ?? metric?.isPositive ?? true;
  const sparkline = metric?.sparkline || [40, 55, 45, 60, 75, 85, 90];

  const maxSparkline = Math.max(...sparkline);
  const minSparkline = Math.min(...sparkline);
  const range = maxSparkline - minSparkline || 1;

  return (
    <Card interactive glowColor="cyan" className="p-5">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-slate-400 tracking-wide uppercase flex items-center gap-1.5">
          {Icon && <Icon className="w-4 h-4 text-cyber-cyan" />}
          <span>{displayLabel}</span>
        </span>

        {badgeText ? (
          <Badge variant={badgeVariant} size="sm">
            {badgeText}
          </Badge>
        ) : (
          displayChange && (
            <div
              className={clsx(
                'inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full border',
                displayPositive
                  ? 'text-cyber-emerald bg-cyber-emerald/10 border-cyber-emerald/20'
                  : 'text-cyber-rose bg-cyber-rose/10 border-cyber-rose/20'
              )}
            >
              {displayPositive ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
              <span>{displayChange}</span>
            </div>
          )
        )}
      </div>

      <div className="mt-3 flex items-baseline justify-between">
        <div>
          <h4 className="text-2xl font-bold font-mono tracking-tight text-white">{displayValue}</h4>
        </div>

        {/* Mini SVG Sparkline */}
        <div className="w-20 h-8 flex items-end justify-between gap-1 opacity-80 hover:opacity-100 transition-opacity">
          {sparkline.map((val, idx) => {
            const heightPercent = Math.max(20, ((val - minSparkline) / range) * 100);
            return (
              <div
                key={idx}
                className="w-1.5 rounded-t bg-gradient-to-t from-cyber-cyan/30 to-cyber-cyan transition-all duration-300 hover:brightness-125"
                style={{ height: `${heightPercent}%` }}
              />
            );
          })}
        </div>
      </div>
    </Card>
  );
};
