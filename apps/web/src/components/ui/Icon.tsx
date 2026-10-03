import React from 'react';

export interface IconProps {
  icon: React.ComponentType<{ className?: string; size?: number; strokeWidth?: number }>;
  size?: number;
  strokeWidth?: number;
  className?: string;
}

export const Icon: React.FC<IconProps> = ({ icon: IconComponent, size = 16, strokeWidth, className = '' }) => {
  return <IconComponent size={size} strokeWidth={strokeWidth} className={className} />;
};
