import React from 'react';
import { cn } from './Glass';

export type BadgeVariant = 'neutral' | 'accent' | 'success' | 'danger' | 'warning';
export type BadgeSize = 'sm' | 'md';

export interface BadgeProps {
  variant?: BadgeVariant;
  size?: BadgeSize;
  children: React.ReactNode;
  className?: string;
  dot?: boolean;
}

export const Badge: React.FC<BadgeProps> = ({
  variant = 'neutral',
  size = 'md',
  children,
  className,
  dot = false,
}) => {
  const sizeClasses = {
    sm: 'text-[11px] px-1.5 py-0.5 rounded gap-1 font-sans font-semibold tracking-[0.06em]',
    md: 'text-xs px-2 py-0.5 rounded-md gap-1.5 font-sans font-semibold tracking-[0.06em]',
  };

  const variantClasses = {
    neutral: 'bg-white/[0.04] text-[#8E8E9A] border border-white/10',
    accent:
      'bg-[#E5202F]/15 text-[#FF5A66] border border-[#E5202F]/30 shadow-[0_0_10px_rgba(229,32,47,0.15)]',
    success: 'bg-[#30D158]/15 text-[#30D158] border border-[#30D158]/30',
    danger: 'bg-[#E5202F]/20 text-[#FF5A66] border border-[#E5202F]/40',
    warning: 'bg-[#FFD60A]/15 text-[#FFD60A] border border-[#FFD60A]/30',
  };

  const dotClasses = {
    neutral: 'bg-[#8E8E9A]',
    accent: 'bg-[#E5202F]',
    success: 'bg-[#30D158]',
    danger: 'bg-[#E5202F]',
    warning: 'bg-[#FFD60A]',
  };

  return (
    <span
      className={cn(
        'inline-flex items-center justify-center uppercase select-none',
        sizeClasses[size],
        variantClasses[variant],
        className,
      )}
    >
      {dot && <span className={cn('w-1.5 h-1.5 rounded-full shrink-0', dotClasses[variant])} />}
      <span>{children}</span>
    </span>
  );
};
