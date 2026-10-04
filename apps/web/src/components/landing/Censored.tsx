import React from 'react';

export interface CensoredProps {
  censor?: boolean;
  className?: string;
}

/**
 * Accessible name obscuration component.
 * Renders "Atr*a" visually with an accent glowing asterisk,
 * while safely exposing "Atria" to screen readers and search engines.
 */
export const Censored: React.FC<CensoredProps> = ({ censor = true, className = '' }) => {
  if (!censor) {
    return <span className={className}>Atria</span>;
  }

  return (
    <span className={`inline-flex items-baseline ${className}`} aria-label="Atria">
      <span aria-hidden="true">Atr</span>
      <span
        aria-hidden="true"
        className="text-[#FF4455] drop-shadow-[0_0_12px_rgba(255,68,85,0.7)] font-mono font-bold select-none"
      >
        *
      </span>
      <span aria-hidden="true">a</span>
    </span>
  );
};
