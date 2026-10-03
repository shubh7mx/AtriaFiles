import React from 'react';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  elevation?: 1 | 2 | 3;
  padding?: 'none' | 'sm' | 'md' | 'lg';
  className?: string;
  interactive?: boolean;
}

export const Card: React.FC<CardProps> = ({
  children,
  elevation = 1,
  padding = 'md',
  className = '',
  interactive = false,
  ...props
}) => {
  const paddingMap = {
    none: 'p-0',
    sm: 'p-3',
    md: 'p-5 sm:p-6',
    lg: 'p-6 sm:p-8',
  };

  const interactiveStyles = interactive
    ? 'cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:border-white/20 active:scale-[0.98]'
    : '';

  return (
    <div
      className={`rounded-2xl bg-[#0D0D14]/80 border border-white/10 backdrop-blur-sm ${paddingMap[padding]} ${interactiveStyles} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
};

export const Page: React.FC<{ children: React.ReactNode; maxWidth?: 'full' | '960' | '720' | '440' | 'md'; className?: string }> = ({
  children,
  maxWidth = '960',
  className = '',
}) => {
  const widthClasses = {
    full: 'max-w-full',
    '960': 'max-w-5xl',
    '720': 'max-w-3xl',
    '440': 'max-w-md',
    md: 'max-w-3xl',
  };

  return (
    <div className={`w-full mx-auto px-4 md:px-6 py-6 ${widthClasses[maxWidth]} ${className}`}>
      {children}
    </div>
  );
};

export const Section: React.FC<{ children: React.ReactNode; gap?: number; title?: string; className?: string }> = ({
  children,
  gap,
  title,
  className = '',
}) => (
  <section className={`w-full ${gap ? `flex flex-col gap-${gap}` : ''} ${className}`}>
    {title && <h2 className="type-h2 font-sans font-bold text-white mb-3">{title}</h2>}
    {children}
  </section>
);

export const Stack: React.FC<{
  children: React.ReactNode;
  gap?: number;
  align?: 'start' | 'center' | 'end';
  justify?: 'start' | 'center' | 'between' | 'end';
  className?: string;
}> = ({ children, gap = 16, align, justify, className = '' }) => {
  const alignClass = align ? `items-${align}` : '';
  const justifyClass = justify ? `justify-${justify}` : '';
  return (
    <div
      className={`flex flex-col ${alignClass} ${justifyClass} ${className}`}
      style={{ gap: `${gap}px` }}
    >
      {children}
    </div>
  );
};

export const Cluster: React.FC<{
  children: React.ReactNode;
  gap?: number;
  justify?: 'start' | 'center' | 'between' | 'end';
  align?: 'start' | 'center' | 'end';
  className?: string;
}> = ({ children, gap = 8, justify = 'start', align = 'center', className = '' }) => {
  const justifyClasses = {
    start: 'justify-start',
    center: 'justify-center',
    between: 'justify-between',
    end: 'justify-end',
  };
  const alignClasses = {
    start: 'items-start',
    center: 'items-center',
    end: 'items-end',
  };

  return (
    <div className={`flex flex-wrap ${justifyClasses[justify]} ${alignClasses[align]} ${className}`} style={{ gap: `${gap}px` }}>
      {children}
    </div>
  );
};

export const Text: React.FC<{
  children: React.ReactNode;
  variant?: 'display' | 'h1' | 'h2' | 'title' | 'title-sm' | 'body' | 'ui' | 'caption';
  weight?: 'normal' | 'medium' | 'semibold' | 'bold';
  muted?: boolean;
  className?: string;
}> = ({ children, variant = 'body', weight, muted = false, className = '' }) => {
  const variantClasses = {
    display: 'type-display',
    h1: 'type-h1',
    h2: 'type-h2',
    title: 'type-title',
    'title-sm': 'text-sm font-semibold font-sans',
    body: 'type-body',
    ui: 'type-ui',
    caption: 'type-caption',
  };

  const weightClasses = {
    normal: 'font-normal',
    medium: 'font-medium',
    semibold: 'font-semibold',
    bold: 'font-bold',
  };

  return (
    <span
      className={`${variantClasses[variant]} ${weight ? weightClasses[weight] : ''} ${
        muted ? 'text-[#8E8E9A]' : ''
      } ${className}`}
    >
      {children}
    </span>
  );
};

export const Label: React.FC<{
  children: React.ReactNode;
  variant?: 'eyebrow' | 'field' | 'hint' | 'section';
  className?: string;
}> = ({ children, variant = 'field', className = '' }) => {
  if (variant === 'eyebrow' || variant === 'section') {
    return (
      <span className={`text-xs font-sans uppercase tracking-[0.06em] text-[#E5202F] font-semibold ${className}`}>
        {children}
      </span>
    );
  }
  return <label className={`text-xs font-sans text-[#8E8E9A] ${className}`}>{children}</label>;
};
