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
  labelShort?: string;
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
      labelShort,
      children,
      className,
      disabled,
      ...motionProps
    },
    ref,
  ) => {
    // Standard sizes with precise heights and padding
    const sizeClasses = {
      sm: 'h-9 px-3.5 text-xs rounded-lg gap-2',
      md: 'h-11 px-5 text-sm rounded-xl gap-2',
      lg: 'h-13 px-6 text-base rounded-xl gap-2.5',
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
        'border border-[#E5202F] text-[#FF5A66] hover:bg-[#E5202F]/10 active:bg-[#E5202F]/20 font-medium',
      outline:
        'border border-white/20 text-[#ECECF1] hover:bg-white/[0.06] active:bg-white/[0.1] font-medium',
    };

    const isDisabled = disabled || isLoading;

    return (
      <motion.button
        ref={ref}
        type="button"
        disabled={isDisabled}
        whileTap={!isDisabled ? { scale: 0.98 } : undefined}
        transition={{ duration: 0.1, ease: 'easeOut' }}
        className={cn(
          'inline-flex items-center justify-center font-sans tracking-wide transition-all duration-150 cursor-pointer select-none',
          'whitespace-nowrap leading-none',
          sizeClasses[size],
          variantClasses[variant],
          isDisabled && 'opacity-40 cursor-not-allowed pointer-events-none',
          className,
        )}
        {...motionProps}
      >
        {isLoading ? (
          <span className="inline-flex items-center justify-center gap-2 shrink-0">
            <Spinner size={size === 'sm' ? 'sm' : 'md'} />
            <span className="min-w-0 truncate">Loading...</span>
          </span>
        ) : (
          <>
            {leftIcon && (
              <span className="shrink-0 flex items-center justify-center pointer-events-none [&>svg]:w-4 [&>svg]:h-4 [&>svg]:block">
                {leftIcon}
              </span>
            )}
            {labelShort ? (
              <>
                <span className="min-w-0 truncate hidden min-[380px]:inline">{children}</span>
                <span className="min-w-0 truncate inline min-[380px]:hidden">{labelShort}</span>
              </>
            ) : (
              <span className="min-w-0 truncate inline-block">{children}</span>
            )}
            {rightIcon && (
              <span className="shrink-0 flex items-center justify-center pointer-events-none [&>svg]:w-4 [&>svg]:h-4 [&>svg]:block">
                {rightIcon}
              </span>
            )}
          </>
        )}
      </motion.button>
    );
  },
);

Button.displayName = 'Button';
