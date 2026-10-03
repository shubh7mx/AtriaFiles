import React from 'react';

export interface StatNumberProps {
  children: React.ReactNode;
  className?: string;
  label?: string;
}

export const StatNumber: React.FC<StatNumberProps> = ({
  children,
  className = '',
  label,
}) => {
  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      <span className="type-display font-mono font-bold text-white tracking-tight leading-none">
        {children}
      </span>
      {label && (
        <span className="text-xs font-mono uppercase tracking-wider text-[#8E8E9A]">
          {label}
        </span>
      )}
    </div>
  );
};
