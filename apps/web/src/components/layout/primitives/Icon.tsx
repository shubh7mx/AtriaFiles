import React from 'react';
import { type LucideIcon } from 'lucide-react';

export interface IconProps {
  icon: LucideIcon;
  size?: 16 | 20 | 24;
  strokeWidth?: number;
  className?: string;
  'aria-label'?: string;
}

const sizeClasses = {
  16: 'w-4 h-4',
  20: 'w-5 h-5',
  24: 'w-6 h-6',
};

export const Icon: React.FC<IconProps> = ({
  icon: IconComponent,
  size = 20,
  strokeWidth = 1.75,
  className = '',
  'aria-label': ariaLabel,
}) => {
  return (
    <IconComponent
      strokeWidth={strokeWidth}
      aria-label={ariaLabel}
      aria-hidden={!ariaLabel}
      className={`shrink-0 ${sizeClasses[size]} ${className}`}
    />
  );
};
