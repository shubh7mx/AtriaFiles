import React from 'react';
import { cn } from './Glass';

export interface SkeletonProps {
  className?: string;
  variant?: 'rectangular' | 'circular' | 'text';
  width?: string | number;
  height?: string | number;
}

export const Skeleton: React.FC<SkeletonProps> = ({
  className,
  variant = 'rectangular',
  width,
  height,
}) => {
  const variantClasses = {
    rectangular: 'rounded-xl',
    circular: 'rounded-full',
    text: 'rounded h-4 w-full',
  };

  return (
    <div
      aria-hidden="true"
      style={{ width, height }}
      className={cn(
        'bg-white/[0.06] animate-shimmer relative overflow-hidden',
        variantClasses[variant],
        className,
      )}
    />
  );
};