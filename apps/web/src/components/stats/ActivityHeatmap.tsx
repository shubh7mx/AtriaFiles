import React from 'react';

export interface ActivityHeatmapProps {
  data: Array<{ date: string; count: number; level: number }>;
  className?: string;
}

const LEVEL_COLORS: Record<number, string> = {
  0: 'rgba(255, 255, 255, 0.05)',
  1: 'rgba(229, 32, 47, 0.25)',
  2: 'rgba(229, 32, 47, 0.50)',
  3: 'rgba(229, 32, 47, 0.75)',
  4: '#E5202F',
};

export const ActivityHeatmap: React.FC<ActivityHeatmapProps> = ({
  data,
  className = '',
}) => {
  // 12 weeks = 12 columns x 7 rows (84 days)
  const weeks = 12;
  const daysPerWeek = 7;

  return (
    <div className={`flex flex-col gap-2 select-none ${className}`}>
      <div className="overflow-x-auto custom-thin-scrollbar pb-1">
        <svg
          width={weeks * 14}
          height={daysPerWeek * 14}
          className="overflow-visible"
          role="img"
          aria-label="12-week activity heatmap"
        >
          {Array.from({ length: weeks }).map((_, colIdx) =>
            Array.from({ length: daysPerWeek }).map((_, rowIdx) => {
              const itemIdx = colIdx * daysPerWeek + rowIdx;
              const item = data[itemIdx] || { date: '', count: 0, level: 0 };
              const color = LEVEL_COLORS[item.level] || LEVEL_COLORS[0];

              return (
                <rect
                  key={`${colIdx}-${rowIdx}`}
                  x={colIdx * 14}
                  y={rowIdx * 14}
                  width="10"
                  height="10"
                  rx="2"
                  fill={color}
                  className="transition-colors duration-150 hover:stroke hover:stroke-white/40"
                >
                  <title>{`${item.date || 'Day'}: ${item.count} activity records`}</title>
                </rect>
              );
            }),
          )}
        </svg>
      </div>

      <div className="flex items-center justify-between text-xs font-mono text-[#8E8E9A]">
        <span>12 Weeks Ago</span>
        <div className="flex items-center gap-1.5">
          <span>Less</span>
          <div className="w-2.5 h-2.5 rounded bg-white/5" />
          <div className="w-2.5 h-2.5 rounded bg-[#E5202F]/30" />
          <div className="w-2.5 h-2.5 rounded bg-[#E5202F]/60" />
          <div className="w-2.5 h-2.5 rounded bg-[#E5202F]" />
          <span>More</span>
        </div>
        <span>Today</span>
      </div>
    </div>
  );
};
