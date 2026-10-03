import React from 'react';
import { motion, type HTMLMotionProps } from 'framer-motion';
import { Spinner } from './Spinner';
import { cn } from './Glass';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline-danger' | 'outline';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps
  extends Omit<HTMLMotionProps<'button'>, 'size' | 'children'> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  children?: React.ReactNode;
  disabled?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'primary',
      size = 'md',
      isLoading = false,
      leftIcon,
      rightIcon,
      children,
      className,
      disabled,
      ...motionProps
    },
    ref,
  ) => {
    // 44px minimum touch target standard
    const sizeClasses = {
      sm: 'min-h-9 px-3.5 py-1.5 text-xs rounded-lg gap-1.5',
      md: 'min-h-11 px-5 py-2.5 text-sm rounded-xl gap-2',
      lg: 'min-h-13 px-6 py-3 text-base rounded-xl gap-2.5',
    };

    const variantClasses = {
      primary:
        'bg-[#E5202F] text-white font-semibold shadow-[0_2px_16px_rgba(229,32,47,0.35)] hover:bg-[#FF3B47] hover:shadow-[0_4px_20px_rgba(229,32,47,0.5)] border border-white/10 active:brightness-95',
      secondary:
        'glass-elevation-1 text-[#ECECF1] hover:bg-white/[0.08] active:bg-white/[0.12] border-white/10 font-medium',
      ghost:
        'text-[#8E8E9A] hover:text-[#ECECF1] hover:bg-white/[0.06] active:bg-white/[0.09] font-medium border-transparent',
      danger:
        'bg-[#E5202F]/15 text-[#FF5A66] border border-[#E5202F]/30 hover:bg-[#E5202F]/25 active:bg-[#E5202F]/35 font-medium',
      'outline-danger':
        'bg-transparent text-[#FF5A66] border border-[#E5202F]/40 hover:bg-[#E5202F]/10 active:bg-[#E5202F]/20 font-medium',
      outline:
        'bg-transparent text-[#ECECF1] border border-white/20 hover:bg-white/[0.06] active:bg-white/[0.1] font-medium',
    };

    return (
      <motion.button
        ref={ref}
        whileHover={!disabled && !isLoading ? { scale: 1.01 } : undefined}
        whileTap={!disabled && !isLoading ? { scale: 0.98 } : undefined}
        transition={{ type: 'spring', stiffness: 500, damping: 30 }}
        disabled={disabled || isLoading}
        className={cn(
          'relative inline-flex items-center justify-center font-sans select-none cursor-pointer transition-colors duration-150 disabled:opacity-40 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FF3B47] focus-visible:ring-offset-2 focus-visible:ring-offset-[#07070A]',
          sizeClasses[size],
          variantClasses[variant],
          className,
        )}
        {...motionProps}
      >
        {isLoading && (
          <span className="absolute inset-0 flex items-center justify-center bg-inherit rounded-inherit">
            <Spinner size="sm" color={variant === 'primary' ? 'white' : 'accent'} />
          </span>
        )}

        <span
          className={cn(
            'inline-flex items-center gap-inherit',
            isLoading && 'invisible opacity-0',
          )}
        >
          {leftIcon && <span className="shrink-0">{leftIcon}</span>}
          <span>{children}</span>
          {rightIcon && <span className="shrink-0">{rightIcon}</span>}
        </span>
      </motion.button>
    );
  },
);

Button.displayName = 'Button';
