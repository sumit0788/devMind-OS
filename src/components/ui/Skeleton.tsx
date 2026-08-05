import React from 'react';
import { clsx } from 'clsx';

interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  className?: string;
}

export const Skeleton: React.FC<SkeletonProps> = ({ className, ...props }) => {
  return (
    <div
      className={clsx(
        'rounded-lg bg-void-800/80 skeleton-shimmer border border-white/5',
        className
      )}
      {...props}
    />
  );
};
