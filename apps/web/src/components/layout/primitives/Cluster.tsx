import React from 'react';

export interface ClusterProps extends React.HTMLAttributes<HTMLDivElement> {
  gap?: 4 | 8 | 12 | 16 | 24;
  align?: 'start' | 'center' | 'end' | 'baseline';
  justify?: 'start' | 'center' | 'end' | 'between';
  wrap?: boolean;
  children: React.ReactNode;
}

const gapClasses = {
  4: 'gap-1',
  8: 'gap-2',
  12: 'gap-3',
  16: 'gap-4',
  24: 'gap-6',
};

const alignClasses = {
  start: 'items-start',
  center: 'items-center',
  end: 'items-end',
  baseline: 'items-baseline',
};

const justifyClasses = {
  start: 'justify-start',
  center: 'justify-center',
  end: 'justify-end',
  between: 'justify-between',
};

export const Cluster: React.FC<ClusterProps> = ({
  gap = 8,
  align = 'center',
  justify = 'start',
  wrap = true,
  className = '',
  children,
  ...rest
}) => {
  return (
    <div
      className={`flex min-w-0 ${wrap ? 'flex-wrap' : 'flex-nowrap'} ${gapClasses[gap]} ${alignClasses[align]} ${justifyClasses[justify]} ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
};
