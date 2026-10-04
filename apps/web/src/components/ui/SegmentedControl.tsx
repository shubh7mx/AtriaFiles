import React, { useRef, useEffect, useState } from 'react';

export interface SegmentedControlOption<T extends string = string> {
  value: T;
  label: React.ReactNode;
  badge?: React.ReactNode;
  icon?: React.ComponentType<{ className?: string }>;
}

export interface SegmentedControlProps<T extends string = string> {
  options: SegmentedControlOption<T>[];
  value: T;
  onChange: (value: T) => void;
  fill?: boolean;
  size?: 'sm' | 'md';
  className?: string;
  ariaLabel?: string;
}

export function SegmentedControl<T extends string = string>({
  options,
  value,
  onChange,
  fill = false,
  className = '',
  ariaLabel = 'View filter',
}: SegmentedControlProps<T>) {
  // If only 1 option, render no control at all as per design contract
  if (options.length <= 1) {
    return null;
  }

  const containerRef = useRef<HTMLDivElement>(null);
  const [indicatorStyle, setIndicatorStyle] = useState<{ left: number; width: number }>({
    left: 0,
    width: 0,
  });
  const [hasMeasured, setHasMeasured] = useState(false);

  // Measure and update active indicator pill position
  useEffect(() => {
    if (!containerRef.current) return;
    const activeButton = containerRef.current.querySelector<HTMLButtonElement>(`[data-value="${value}"]`);
    if (activeButton) {
      const containerRect = containerRef.current.getBoundingClientRect();
      const buttonRect = activeButton.getBoundingClientRect();
      setIndicatorStyle({
        left: buttonRect.left - containerRect.left + containerRef.current.scrollLeft,
        width: buttonRect.width,
      });
      setHasMeasured(true);
    }
  }, [value, options]);

  return (
    <div
      ref={containerRef}
      role="tablist"
      aria-label={ariaLabel}
      className={`relative inline-flex items-center p-[2px] gap-[2px] rounded-xl bg-white/[0.04] border border-white/10 overflow-x-auto no-scrollbar snap-x select-none max-w-full ${
        fill ? 'w-full flex' : 'w-fit max-w-full'
      } ${className}`}
      style={{
        display: fill ? 'flex' : 'inline-flex',
        width: fill ? '100%' : 'fit-content',
        maxWidth: '100%',
      }}
    >
      {/* Sliding selected pill */}
      {hasMeasured && indicatorStyle.width > 0 && (
        <div
          aria-hidden="true"
          className="absolute top-[2px] bottom-[2px] rounded-[10px] bg-white/10 border border-white/15 shadow-sm transition-all duration-150 ease-out pointer-events-none z-0"
          style={{
            transform: `translateX(${indicatorStyle.left - 2}px)`,
            width: `${indicatorStyle.width}px`,
          }}
        />
      )}

      {options.map((option) => {
        const isSelected = option.value === value;
        const Icon = option.icon;

        return (
          <button
            key={option.value}
            role="tab"
            type="button"
            data-value={option.value}
            aria-selected={isSelected}
            onClick={() => onChange(option.value)}
            className={`relative z-10 flex items-center justify-center gap-1.5 px-3 py-1.5 min-h-[36px] min-w-[44px] rounded-[10px] text-xs font-semibold font-sans transition-colors snap-start cursor-pointer ${
              fill ? 'flex-1' : 'flex-initial'
            } ${
              isSelected
                ? 'text-white'
                : 'text-[#8E8E9A] hover:text-white/80 hover:bg-white/[0.02]'
            }`}
          >
            {Icon && <Icon className="w-3.5 h-3.5 shrink-0" />}
            <span className="truncate">{option.label}</span>
            {option.badge && (
              <span className="ml-1 text-[10px] font-mono px-1.5 py-0.2 rounded-full bg-white/10 text-white/90">
                {option.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
