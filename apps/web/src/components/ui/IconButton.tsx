import React from 'react';
import { motion, type HTMLMotionProps } from 'framer-motion';
import { Spinner } from './Spinner';
import { cn } from './Glass';

export type IconButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type IconButtonSize = 'sm' | 'md' | 'lg';

export interface IconButtonProps
  extends Omit<HTMLMotionProps<'button'>, 'size' | 'children'> {
  variant?: IconButtonVariant;
  size?: IconButtonSize;
  isLoading?: boolean;
  'aria-label': string; // Required for accessibility
  children: React.ReactNode;
  disabled?: boolean;
}

export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
  (
    {
      variant = 'secondary',
      size = 'md',
      isLoading = false,
      'aria-label': ariaLabel,
      children,
      className,
      disabled,
      ...motionProps
    },
    ref,
  ) => {
    const sizeClasses = {
      sm: 'w-9 h-9 rounded-lg',
      md: 'w-11 h-11 rounded-xl',
      lg: 'w-13 h-13 rounded-2xl',
    };

    const variantClasses = {
      primary:
        'bg-[#E5202F] text-white shadow-[0_2px_16px_rgba(229,32,47,0.35)] hover:bg-[#FF3B47] hover:shadow-[0_4px_20px_rgba(229,32,47,0.5)] border border-white/10',
      secondary:
        'glass-elevation-1 text-[#ECECF1] hover:bg-white/[0.08] active:bg-white/[0.12] border-white/10',
      ghost:
        'text-[#8E8E9A] hover:text-[#ECECF1] hover:bg-white/[0.06] active:bg-white/[0.09] border-transparent',
      danger:
        'bg-[#E5202F]/15 text-[#FF5A66] border border-[#E5202F]/30 hover:bg-[#E5202F]/25 active:bg-[#E5202F]/35',
    };

    const isDisabled = disabled || isLoading;

    return (
      <motion.button
        ref={ref}
        type="button"
        aria-label={ariaLabel}
        disabled={isDisabled}
        whileTap={!isDisabled ? { scale: 0.95 } : undefined}
        transition={{ duration: 0.1, ease: 'easeOut' }}
        className={cn(
          'inline-flex items-center justify-center shrink-0 leading-none transition-all duration-150 cursor-pointer select-none',
          '[&>svg]:w-4 [&>svg]:h-4 [&>svg]:block',
          sizeClasses[size],
          variantClasses[variant],
          isDisabled && 'opacity-40 cursor-not-allowed pointer-events-none',
          className,
        )}
        {...motionProps}
      >
        {isLoading ? <Spinner size="sm" /> : children}
      </motion.button>
    );
  },
);

IconButton.displayName = 'IconButton';
