import React from 'react';

export interface PageProps extends React.HTMLAttributes<HTMLDivElement> {
  maxWidth?: '960' | '720' | '440' | 'full';
  children: React.ReactNode;
}

export const Page: React.FC<PageProps> = ({
  maxWidth = '960',
  className = '',
  children,
  ...rest
}) => {
  const widthClass =
    maxWidth === '720'
      ? 'max-text-width'
      : maxWidth === '440'
        ? 'max-form-width'
        : maxWidth === 'full'
          ? 'w-full'
          : 'max-page-width';

  return (
    <div
      className={`page-container-pad py-4 md:py-6 lg:py-8 ${widthClass} ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
};
