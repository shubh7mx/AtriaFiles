import React from 'react';
import { cn } from './Glass';

export interface SpinnerProps {
  size?: 'sm' | 'md' | 'lg';
  color?: 'white' | 'accent';
  className?: string;
}

export const Spinner: React.FC<SpinnerProps> = ({ size = 'md', color = 'accent', className }) => {
  const sizeMap = {
    sm: 'w-4 h-4 border-2',
    md: 'w-5 h-5 border-2',
    lg: 'w-7 h-7 border-[3px]',
  };

  const colorMap = {
    accent: 'border-[#FF3B47]/25 border-t-[#FF3B47]',
    white: 'border-white/20 border-t-white',
  };

  return (
    <div
      role="status"
      aria-label="Loading"
      className={cn(
        'inline-block rounded-full border-solid animate-spin shrink-0',
        sizeMap[size],
        colorMap[color],
        className,
      )}
    />
  );
};
