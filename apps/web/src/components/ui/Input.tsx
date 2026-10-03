import React from 'react';
import { cn } from './Glass';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  controlSize?: 'sm' | 'md' | 'lg';
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, helperText, leftIcon, rightIcon, controlSize = 'md', className, id, disabled, ...props }, ref) => {
    const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

    const heightClass =
      controlSize === 'sm' ? 'h-9' : controlSize === 'lg' ? 'h-13' : 'h-11';

    return (
      <div className="w-full flex flex-col gap-2 text-left">
        {label && (
          <label htmlFor={inputId} className="field-label">
            {label}
          </label>
        )}
        <div className="relative flex items-center">
          {leftIcon && (
            <div className="absolute left-3.5 text-[#8E8E9A] pointer-events-none flex items-center">
              {leftIcon}
            </div>
          )}
          <input
            id={inputId}
            ref={ref}
            disabled={disabled}
            className={cn(
              'w-full px-4 rounded-xl bg-white/[0.04] text-[#ECECF1] placeholder-[#8E8E9A]/60 text-base font-sans',
              'border border-white/10 transition-all duration-150',
              'hover:border-white/20 hover:bg-white/[0.06]',
              'focus:outline-none focus:border-[#E5202F] focus:ring-0',
              'disabled:opacity-40 disabled:cursor-not-allowed',
              Boolean(error) && 'border-[#E5202F] focus:border-[#E5202F]',
              leftIcon ? 'pl-10' : 'pl-4',
              rightIcon ? 'pr-10' : 'pr-4',
              heightClass,
              className,
            )}
            {...props}
          />
          {rightIcon && (
            <div className="absolute right-3.5 text-[#8E8E9A] pointer-events-none flex items-center">
              {rightIcon}
            </div>
          )}
        </div>
        {error ? (
          <span className="type-caption text-[#FF5A66] font-sans">{error}</span>
        ) : helperText ? (
          <span className="type-caption text-[#8E8E9A] font-sans">{helperText}</span>
        ) : null}
      </div>
    );
  },
);

Input.displayName = 'Input';
