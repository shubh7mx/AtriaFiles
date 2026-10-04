import React from 'react';

export interface CensoredProps {
  censor?: boolean;
  className?: string;
}

/**
 * Accessible name obscuration component.
 * Renders "Atr*a" visually with an accent glowing asterisk and
 * a flickering vertical neon rectangle underneath, like a broken neon sign.
 * Exposes "Atria" cleanly to screen readers and search engines.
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
        className="relative inline-flex flex-col items-center justify-center mx-[1px]"
      >
        <span className="text-[#FF4455] drop-shadow-[0_0_14px_rgba(255,68,85,0.8)] font-mono font-bold select-none animate-[neonFlicker_3.5s_infinite]">
          *
        </span>
        {/* Broken Neon Vertical Rectangle Element */}
        <span
          className="absolute -bottom-1.5 w-1 h-3 rounded-full bg-[#E5202F] shadow-[0_0_10px_#FF4455] animate-[neonFlicker_2.8s_infinite] opacity-90"
        />
      </span>
      <span aria-hidden="true">a</span>
    </span>
  );
};

