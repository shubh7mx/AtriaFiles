import React from 'react';

export type TextVariant =
  | 'caption'
  | 'ui'
  | 'body'
  | 'title-sm'
  | 'title'
  | 'h1'
  | 'display';

export interface TextProps extends React.HTMLAttributes<HTMLElement> {
  variant?: TextVariant;
  as?: 'p' | 'span' | 'h1' | 'h2' | 'h3' | 'h4' | 'div';
  weight?: 'normal' | 'medium' | 'semibold' | 'bold';
  muted?: boolean;
  accent?: boolean;
  mono?: boolean;
  children: React.ReactNode;
}

const variantClasses: Record<TextVariant, string> = {
  caption: 'type-caption',
  ui: 'type-ui',
  body: 'type-body',
  'title-sm': 'type-title-sm',
  title: 'type-title',
  h1: 'type-h1',
  display: 'type-display',
};

const weightClasses = {
  normal: 'font-normal',
  medium: 'font-medium',
  semibold: 'font-semibold',
  bold: 'font-bold',
};

export const Text: React.FC<TextProps> = ({
  variant = 'body',
  as: Tag = 'p',
  weight,
  muted = false,
  accent = false,
  mono = false,
  className = '',
  children,
  ...rest
}) => {
  const colorClass = accent
    ? 'text-[#FF5A66]'
    : muted
      ? 'text-[#8E8E9A]'
      : 'text-[#ECECF1]';

  const fontClass = mono ? 'font-mono' : '';
  const explicitWeight = weight ? weightClasses[weight] : '';

  return (
    <Tag
      data-meta={mono ? 'true' : undefined}
      className={`${variantClasses[variant]} ${colorClass} ${fontClass} ${explicitWeight} min-w-0 ${className}`}
      {...rest}
    >
      {children}
    </Tag>
  );
};
