import React from 'react';

export interface CensoredProps {
  censor?: boolean;
  className?: string;
}

/**
 * Accessible name obscuration component.
 * Renders "Atr i a" visually where "i" is rendered in matching Space Grotesk font with
 * a red flickering broken neon sign glow effect, while the static asterisk stays clean,
 * and the entire word is exposed as "Atria" for accessibility and SEO.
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
        className="inline-block text-[#FF4455] font-sans font-extrabold select-none animate-[neonFlicker_2.6s_infinite] mx-[0.5px]"
        style={{
          textShadow: '0 0 12px rgba(255, 68, 85, 0.9), 0 0 24px rgba(229, 32, 47, 0.6)',
        }}
      >
        i
      </span>
      <span aria-hidden="true">a</span>
    </span>
  );
};


