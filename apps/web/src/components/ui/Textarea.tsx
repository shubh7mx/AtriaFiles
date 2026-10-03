import React from 'react';
import { cn } from './Glass';

export interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  helperText?: string;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ label, error, helperText, className, id, disabled, rows = 3, ...props }, ref) => {
    const textareaId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

    return (
      <div className="w-full flex flex-col gap-1.5 text-left">
        {label && (
          <label
            htmlFor={textareaId}
            className="text-xs font-semibold text-[#C4C4D0] uppercase tracking-wider"
          >
            {label}
          </label>
        )}
        <textarea
          id={textareaId}
          ref={ref}
          rows={rows}
          disabled={disabled}
          className={cn(
            'w-full px-4 py-3 rounded-xl bg-white/[0.04] text-[#ECECF1] placeholder-[#8E8E9A]/60 text-sm font-sans resize-y',
            'border border-white/10 transition-all duration-200',
            'hover:border-white/20 hover:bg-white/[0.06]',
            'focus:outline-none focus:border-[#E5202F] focus:ring-2 focus:ring-[#E5202F]/30 focus:bg-white/[0.08]',
            'disabled:opacity-40 disabled:cursor-not-allowed',
            error && 'border-[#E5202F] focus:border-[#E5202F] focus:ring-[#E5202F]/30',
            className,
          )}
          {...props}
        />
        {error ? (
          <p className="text-xs text-[#E5202F] font-medium mt-0.5">{error}</p>
        ) : helperText ? (
          <p className="text-xs text-[#8E8E9A] mt-0.5">{helperText}</p>
        ) : null}
      </div>
    );
  },
);

Textarea.displayName = 'Textarea';