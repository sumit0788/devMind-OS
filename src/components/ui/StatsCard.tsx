import React from 'react';
import { Card } from './Card';
import type { SystemMetric } from '../../types';
import { TrendingUp, TrendingDown } from 'lucide-react';
import { clsx } from 'clsx';

interface StatsCardProps {
  metric: SystemMetric;
}

export const StatsCard: React.FC<StatsCardProps> = ({ metric }) => {
  const maxSparkline = Math.max(...metric.sparkline);
  const minSparkline = Math.min(...metric.sparkline);
  const range = maxSparkline - minSparkline || 1;

  return (
    <Card interactive glowColor="cyan" className="p-5">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-slate-400 tracking-wide uppercase">
          {metric.label}
        </span>
        <div
          className={clsx(
            'inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full border',
            metric.isPositive
              ? 'text-cyber-emerald bg-cyber-emerald/10 border-cyber-emerald/20'
              : 'text-cyber-rose bg-cyber-rose/10 border-cyber-rose/20'
          )}
        >
          {metric.isPositive ? (
            <TrendingUp className="w-3 h-3" />
          ) : (
            <TrendingDown className="w-3 h-3" />
          )}
          <span>{metric.change}</span>
        </div>
      </div>

      <div className="mt-3 flex items-baseline justify-between">
        <div>
          <h4 className="text-2xl font-bold font-mono tracking-tight text-white">
            {metric.value}
          </h4>
          {metric.unit && (
            <p className="text-[11px] text-slate-500 font-mono mt-0.5">
              {metric.unit}
            </p>
          )}
        </div>

        {/* Mini SVG Sparkline */}
        <div className="w-24 h-10 flex items-end justify-between gap-1 opacity-80 hover:opacity-100 transition-opacity">
          {metric.sparkline.map((val, idx) => {
            const heightPercent = Math.max(15, ((val - minSparkline) / range) * 100);
            return (
              <div
                key={idx}
                className="w-2 rounded-t bg-gradient-to-t from-cyber-cyan/30 to-cyber-cyan transition-all duration-300 hover:brightness-125"
                style={{ height: `${heightPercent}%` }}
              />
            );
          })}
        </div>
      </div>
    </Card>
  );
};
