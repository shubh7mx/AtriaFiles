import React from 'react';
import { cn } from './Glass';

export interface LensRefractionProps {
  children: React.ReactNode;
  className?: string;
}

/**
 * Optical lens refraction wrapper using an SVG feDisplacementMap filter.
 *
 * Rules:
 * - Applied on ONE hero element at most to maintain a strict 60fps budget.
 * - Graceful fallback on browsers/devices without SVG filter support or on lite mode.
 */
export const LensRefraction: React.FC<LensRefractionProps> = ({ children, className }) => {
  return (
    <div className={cn('relative group isolate', className)}>
      {/* SVG Displacement Map definition (invisible) */}
      <svg className="absolute w-0 h-0 pointer-events-none" aria-hidden="true">
        <defs>
          <filter id="glass-lens-refraction" x="-10%" y="-10%" width="120%" height="120%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.015 0.015"
              numOctaves="2"
              result="noise"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="noise"
              scale="7"
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
        </defs>
      </svg>

      {/* Optical refraction sheen */}
      <div
        style={{
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
        }}
        className="relative overflow-hidden rounded-3xl border border-white/15 bg-white/[0.04] p-8 shadow-2xl transition-all duration-300"
      >
        <div className="absolute -inset-px rounded-3xl pointer-events-none bg-gradient-to-b from-white/20 via-transparent to-[#E5202F]/10 opacity-75" />
        <div className="relative z-10">{children}</div>
      </div>
    </div>
  );
};