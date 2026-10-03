import React from 'react';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  padding?: 'sm' | 'md' | 'lg';
  elevation?: 1 | 2 | 3;
  children: React.ReactNode;
}

export const Card: React.FC<CardProps> = ({
  padding = 'md',
  elevation = 1,
  className = '',
  children,
  ...rest
}) => {
  const padClass =
    padding === 'sm'
      ? 'p-3'
      : padding === 'lg'
        ? 'p-6 md:p-8'
        : 'p-4 md:p-6';

  const elevationClass = `glass-elevation-${elevation}`;

  return (
    <div
      className={`rounded-xl border border-white/10 ${elevationClass} ${padClass} min-w-0 ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
};
