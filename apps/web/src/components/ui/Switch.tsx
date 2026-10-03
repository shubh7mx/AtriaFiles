import React from 'react';
import { motion } from 'framer-motion';
import { cn } from './Glass';

export interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  label?: string;
  description?: string;
  className?: string;
}

export const Switch: React.FC<SwitchProps> = ({
  checked,
  onChange,
  disabled = false,
  label,
  description,
  className,
}) => {
  return (
    <label
      className={cn(
        'inline-flex items-center justify-between gap-3 cursor-pointer select-none',
        disabled && 'opacity-40 cursor-not-allowed pointer-events-none',
        className,
      )}
    >
      {(label || description) && (
        <div className="flex flex-col text-left">
          {label && <span className="text-sm font-medium text-[#ECECF1]">{label}</span>}
          {description && <span className="text-xs text-[#8E8E9A]">{description}</span>}
        </div>
      )}
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          'relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full p-0.5 transition-colors duration-200 ease-in-out border border-white/15',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5202F] focus-visible:ring-offset-2 focus-visible:ring-offset-[#07070A]',
          checked ? 'bg-[#E5202F]' : 'bg-white/10 hover:bg-white/15',
        )}
      >
        <motion.span
          layout
          transition={{
            type: 'spring',
            stiffness: 500,
            damping: 30,
          }}
          className={cn(
            'pointer-events-none inline-block h-5.5 w-5.5 rounded-full bg-white shadow-md transform',
            checked ? 'translate-x-5' : 'translate-x-0',
          )}
        />
      </button>
    </label>
  );
};