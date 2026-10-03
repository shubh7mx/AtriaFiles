import React from 'react';
import { COMING_SOON_REGISTRY } from '../../content/coming-soon';

export interface ComingSoonProps {
  featureId: keyof typeof COMING_SOON_REGISTRY;
  className?: string;
  children?: React.ReactNode;
}

export const ComingSoon: React.FC<ComingSoonProps> = ({ featureId, className = '', children }) => {
  const feat = COMING_SOON_REGISTRY[featureId];
  if (!feat) return null;

  return (
    <div
      title={feat.tooltip}
      aria-label={feat.tooltip}
      className={`inline-flex items-center gap-1.5 opacity-50 cursor-not-allowed select-none ${className}`}
    >
      {children || <span className="text-xs font-sans text-[#8E8E9A]">{feat.label}</span>}
    </div>
  );
};
