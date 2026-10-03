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
    // 44px touch target by default
    const sizeClasses = {
      sm: 'w-9 h-9 min-w-9 min-h-9 rounded-lg',
      md: 'w-11 h-11 min-w-11 min-h-11 rounded-xl',
      lg: 'w-13 h-13 min-w-13 min-h-13 rounded-2xl',
    };

    const variantClasses = {
      primary:
        'bg-gradient-to-r from-[#E5202F] to-[#FF3B47] text-white shadow-[0_4px_16px_rgba(229,32,47,0.35)] hover:shadow-[0_6px_22px_rgba(229,32,47,0.5)] border border-white/20',
      secondary:
        'glass-elevation-1 text-[#ECECF1] hover:bg-white/[0.08] active:bg-white/[0.12] border-white/10',
      ghost:
        'text-[#C4C4D0] hover:text-[#ECECF1] hover:bg-white/[0.06] active:bg-white/[0.09] border-transparent',
      danger:
        'bg-[#E5202F]/15 text-[#FF5A66] border border-[#E5202F]/30 hover:bg-[#E5202F]/25 active:bg-[#E5202F]/35',
    };

    return (
      <motion.button
        ref={ref}
        aria-label={ariaLabel}
        whileHover={!disabled && !isLoading ? { scale: 1.05 } : undefined}
        whileTap={!disabled && !isLoading ? { scale: 0.92 } : undefined}
        transition={{ type: 'spring', stiffness: 500, damping: 28 }}
        disabled={disabled || isLoading}
        className={cn(
          'relative inline-flex items-center justify-center cursor-pointer select-none transition-colors duration-150',
          'disabled:opacity-40 disabled:pointer-events-none',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF3B47] focus-visible:ring-offset-2 focus-visible:ring-offset-[#07070A]',
          sizeClasses[size],
          variantClasses[variant],
          className,
        )}
        {...motionProps}
      >
        {isLoading ? (
          <Spinner size="sm" color={variant === 'primary' ? 'white' : 'accent'} />
        ) : (
          children
        )}
      </motion.button>
    );
  },
);

IconButton.displayName = 'IconButton';
