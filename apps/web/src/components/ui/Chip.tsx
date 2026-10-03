import React from 'react';
import { motion, type HTMLMotionProps } from 'framer-motion';
import { cn } from './Glass';

export interface ChipProps extends Omit<HTMLMotionProps<'button'>, 'children'> {
  selected?: boolean;
  children: React.ReactNode;
  icon?: React.ReactNode;
  count?: number;
  onRemove?: (e: React.MouseEvent) => void;
}

export const Chip = React.forwardRef<HTMLButtonElement, ChipProps>(
  ({ selected = false, children, icon, count, onRemove, className, disabled, ...props }, ref) => {
    return (
      <motion.button
        ref={ref}
        type="button"
        disabled={disabled}
        whileTap={
          !disabled
            ? { scale: 0.95, transition: { type: 'spring', stiffness: 450, damping: 28 } }
            : undefined
        }
        className={cn(
          'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium cursor-pointer select-none transition-all duration-150',
          'border disabled:opacity-40 disabled:cursor-not-allowed',
          selected
            ? 'bg-[#E5202F]/20 text-[#FF3B47] border-[#E5202F]/40 shadow-[0_0_12px_rgba(229,32,47,0.2)]'
            : 'bg-white/[0.04] text-[#C4C4D0] border-white/10 hover:bg-white/[0.08] hover:border-white/20 active:bg-white/[0.12]',
          className,
        )}
        {...props}
      >
        {icon && <span className="text-current shrink-0">{icon}</span>}
        <span>{children}</span>
        {count !== undefined && (
          <span
            className={cn(
              'px-1.5 py-0.5 rounded-full text-xs font-bold font-mono',
              selected ? 'bg-[#E5202F]/30 text-white' : 'bg-white/10 text-[#8E8E9A]',
            )}
          >
            {count}
          </span>
        )}
        {onRemove && (
          <span
            role="button"
            tabIndex={0}
            onClick={(e) => {
              e.stopPropagation();
              onRemove(e);
            }}
            className="hover:text-white -mr-1 p-0.5 rounded-full hover:bg-white/10"
          >
            ×
          </span>
        )}
      </motion.button>
    );
  },
);

Chip.displayName = 'Chip';
