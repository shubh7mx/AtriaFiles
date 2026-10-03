import React from 'react';

export interface SectionProps extends React.HTMLAttributes<HTMLElement> {
  gap?: 8 | 12 | 16 | 24 | 32;
  children: React.ReactNode;
}

const gapClasses = {
  8: 'space-y-2',
  12: 'space-y-3',
  16: 'space-y-4',
  24: 'space-y-6',
  32: 'space-y-8',
};

export const Section: React.FC<SectionProps> = ({
  gap = 16,
  className = '',
  children,
  ...rest
}) => {
  return (
    <section
      className={`w-full min-w-0 py-2 md:py-4 ${gapClasses[gap]} ${className}`}
      {...rest}
    >
      {children}
    </section>
  );
};
