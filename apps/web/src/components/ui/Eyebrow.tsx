import React from 'react';

export interface EyebrowProps {
  children: React.ReactNode;
  className?: string;
  dot?: boolean;
}

export const Eyebrow: React.FC<EyebrowProps> = ({ children, className = '', dot = false }) => {
  return (
    <span
      className={`inline-flex items-center gap-2 text-xs font-sans uppercase tracking-[0.06em] text-[#E5202F] font-semibold select-none ${className}`}
    >
      {dot && <span className="w-1.5 h-1.5 rounded-full bg-[#E5202F] shrink-0" />}
      {children}
    </span>
  );
};
