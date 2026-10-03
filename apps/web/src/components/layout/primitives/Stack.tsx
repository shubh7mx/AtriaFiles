import React from 'react';

export type SpacingScaleValue = 4 | 8 | 12 | 16 | 24 | 32 | 48 | 64;

export interface StackProps extends React.HTMLAttributes<HTMLDivElement> {
  gap?: SpacingScaleValue;
  align?: 'start' | 'center' | 'end' | 'stretch';
  children: React.ReactNode;
}

const gapClasses: Record<SpacingScaleValue, string> = {
  4: 'gap-1',
  8: 'gap-2',
  12: 'gap-3',
  16: 'gap-4',
  24: 'gap-6',
  32: 'gap-8',
  48: 'gap-12',
  64: 'gap-16',
};

const alignClasses = {
  start: 'items-start',
  center: 'items-center',
  end: 'items-end',
  stretch: 'items-stretch',
};

export const Stack: React.FC<StackProps> = ({
  gap = 16,
  align = 'stretch',
  className = '',
  children,
  ...rest
}) => {
  return (
    <div
      className={`flex flex-col min-w-0 ${gapClasses[gap]} ${alignClasses[align]} ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
};
