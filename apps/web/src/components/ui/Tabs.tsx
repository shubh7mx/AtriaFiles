import React from 'react';
import { motion } from 'framer-motion';
import { cn } from './Glass';

export interface TabItem {
  id: string;
  label: string;
  icon?: React.ReactNode;
  badge?: string | number;
}

export interface TabsProps {
  items: TabItem[];
  activeId: string;
  onChange: (id: string) => void;
  className?: string;
  layoutId?: string;
}

/**
 * Segmented glass tabs with fluid sliding spring pill.
 */
export const Tabs: React.FC<TabsProps> = ({
  items,
  activeId,
  onChange,
  className,
  layoutId = 'active-tab-indicator',
}) => {
  return (
    <div
      role="tablist"
      className={cn(
        'relative inline-flex items-center p-1 rounded-2xl glass-elevation-1 border border-white/10 select-none',
        className,
      )}
    >
      {items.map((tab) => {
        const isActive = tab.id === activeId;

        return (
          <button
            key={tab.id}
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(tab.id)}
            className={cn(
              'relative z-10 inline-flex items-center justify-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium rounded-xl transition-colors duration-150 cursor-pointer min-h-9',
              isActive ? 'text-white font-semibold' : 'text-[#8E8E9A] hover:text-[#ECECF1]',
            )}
          >
            {isActive && (
              <motion.div
                layoutId={layoutId}
                transition={{
                  type: 'spring',
                  stiffness: 420,
                  damping: 32,
                }}
                className="absolute inset-0 rounded-xl bg-white/[0.12] border border-white/20 shadow-sm"
              />
            )}
            {tab.icon && <span className="relative z-20 shrink-0">{tab.icon}</span>}
            <span className="relative z-20">{tab.label}</span>
            {tab.badge !== undefined && (
              <span className="relative z-20 px-1.5 py-0.5 rounded-full text-xs font-mono bg-white/15 text-white">
                {tab.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};
