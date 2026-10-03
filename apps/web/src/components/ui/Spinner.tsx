import React from 'react';
import { cn } from './Glass';

export interface SpinnerProps {
  size?: 'sm' | 'md' | 'lg';
  color?: 'white' | 'accent';
  className?: string;
}

export const Spinner: React.FC<SpinnerProps> = ({ size = 'md', color = 'accent', className }) => {
  const sizeMap = {
    sm: 'w-3.5 h-3.5 border-2',
    md: 'w-5 h-5 border-2',
    lg: 'w-7 h-7 border-4',
  };

  const colorMap = {
    accent: 'border-t-[#E5202F]',
    white: 'border-t-white',
  };

  return (
    <div
      role="status"
      aria-label="Loading"
      className={cn(
        'inline-block rounded-full border-solid border-white/20 animate-spin',
        sizeMap[size],
        colorMap[color],
        className,
      )}
    />
  );
};
