import React from 'react';
import { Eyebrow } from './Eyebrow';

export interface PageHeaderProps {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
  className?: string;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  eyebrow,
  title,
  description,
  actions,
  className = '',
}) => {
  return (
    <header className={`flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-white/5 ${className}`}>
      <div className="flex flex-col gap-2">
        {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
        <h1 className="type-h1 font-sans font-bold text-white tracking-tight">
          {title}
        </h1>
        {description && (
          <p className="type-body text-[#8E8E9A] max-w-2xl font-sans">
            {description}
          </p>
        )}
      </div>

      {actions && <div className="flex items-center gap-3 shrink-0">{actions}</div>}
    </header>
  );
};
