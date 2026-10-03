import React from 'react';
import { cn } from './Glass';

export interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  action,
  className,
}) => {
  return (
    <div
      className={cn(
        'glass-elevation-1 rounded-2xl p-8 sm:p-12 flex flex-col items-center justify-center text-center gap-4 max-w-md mx-auto',
        className,
      )}
    >
      {icon && (
        <div className="w-14 h-14 rounded-2xl bg-white/[0.05] border border-white/10 flex items-center justify-center text-[#E5202F] shadow-inner">
          {icon}
        </div>
      )}
      <div className="space-y-1.5">
        <h3 className="text-lg font-bold font-display text-[#ECECF1]">{title}</h3>
        {description && <p className="text-xs sm:text-sm text-[#8E8E9A] max-w-xs">{description}</p>}
      </div>
      {action && <div className="pt-2">{action}</div>}
    </div>
  );
};