import React from 'react';

export interface LabelProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'section' | 'eyebrow' | 'field';
  children: React.ReactNode;
}

export const Label: React.FC<LabelProps> = ({
  variant = 'section',
  className = '',
  children,
  ...rest
}) => {
  const variantClass =
    variant === 'eyebrow'
      ? 'section-label-accent'
      : variant === 'field'
        ? 'field-label'
        : 'section-label';

  return (
    <span className={`${variantClass} select-none ${className}`} {...rest}>
      {children}
    </span>
  );
};
