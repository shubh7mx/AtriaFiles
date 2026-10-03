import React, { useMemo } from 'react';

export interface KarmaSparklineProps {
  data: number[];
  height?: number;
  className?: string;
}

export const KarmaSparkline: React.FC<KarmaSparklineProps> = ({
  data,
  height = 48,
  className = '',
}) => {
  const points = useMemo(() => {
    if (!data || data.length === 0) return '';
    const min = Math.min(...data);
    const max = Math.max(...data);
    const range = max - min || 1;
    const width = 100;

    return data
      .map((val, idx) => {
        const x = (idx / (data.length - 1 || 1)) * width;
        const y = height - ((val - min) / range) * (height - 8) - 4;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }, [data, height]);

  if (!data || data.length === 0) {
    return (
      <div className="h-12 flex items-center justify-center text-xs font-mono text-[#8E8E9A]">
        No trend records yet
      </div>
    );
  }

  return (
    <div className={`w-full overflow-hidden ${className}`}>
      <svg
        viewBox={`0 0 100 ${height}`}
        preserveAspectRatio="none"
        className="w-full overflow-visible"
        style={{ height }}
        role="img"
        aria-label="30-day karma progression graph"
      >
        <defs>
          <linearGradient id="sparklineRedGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#E5202F" stopOpacity="0.3" />
            <stop offset="100%" stopColor="#E5202F" stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {/* Fill Area */}
        {points && (
          <polygon
            points={`0,${height} ${points} 100,${height}`}
            fill="url(#sparklineRedGrad)"
          />
        )}

        {/* Sparkline Stroke */}
        {points && (
          <polyline
            points={points}
            fill="none"
            stroke="#E5202F"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
      </svg>
    </div>
  );
};
