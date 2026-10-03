import React from 'react';

export interface EyebrowProps {
  children: React.ReactNode;
  className?: string;
}

export const Eyebrow: React.FC<EyebrowProps> = ({ children, className = '' }) => {
  return (
    <div
      className={`inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#E5202F] font-bold select-none ${className}`}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-[#E5202F]" aria-hidden="true" />
      <span>{children}</span>
    </div>
  );
};
