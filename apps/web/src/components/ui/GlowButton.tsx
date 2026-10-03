import React from 'react';
import { Button, type ButtonProps } from './Button';

export interface GlowButtonProps extends ButtonProps {
  glowColor?: string;
}

export const GlowButton: React.FC<GlowButtonProps> = ({
  children,
  className = '',
  ...props
}) => {
  return (
    <Button
      variant="primary"
      className={`shadow-[0_0_24px_rgba(229,32,47,0.35)] hover:shadow-[0_0_32px_rgba(229,32,47,0.55)] transition-shadow ${className}`}
      {...props}
    >
      {children}
    </Button>
  );
};
