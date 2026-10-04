import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { COPY } from '../../content/copy';

export interface GlassFooterProps {
  onToggleFx?: (enabled: boolean) => void;
  fxEnabled?: boolean;
}

export const GlassFooter: React.FC<GlassFooterProps> = ({ onToggleFx }) => {
  const [fx, setFx] = useState(() => {
    if (typeof window === 'undefined') return true;
    return localStorage.getItem('af_fx_enabled') !== 'false';
  });

  const handleFxToggle = () => {
    const nextVal = !fx;
    setFx(nextVal);
    if (typeof window !== 'undefined') {
      localStorage.setItem('af_fx_enabled', String(nextVal));
    }
    onToggleFx?.(nextVal);
  };

  return (
    <footer className="py-16 text-left select-none relative z-10 border-t border-white/[0.08] bg-[#07070A]">
      <div className="max-w-[1120px] mx-auto px-4 md:px-6 lg:px-8 space-y-12">
        {/* Top Footer Row: Logo & Bracket Links */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 pb-8 border-b border-white/[0.06]">
          <Link to="/" className="flex items-center gap-2.5">
            <img src="/logo.svg" alt="AtriaFiles Logo" className="w-6 h-6 object-contain" />
            <span className="font-bold text-base text-white tracking-tight">
              AtriaFiles<span className="text-[#E5202F]">_</span>
            </span>
          </Link>

          {/* Bracket Styled Links */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-mono text-[#9A9AA8]">
            <Link to="/rules" className="hover:text-white transition-colors">
              [ Read the rules ]
            </Link>
            <Link to="/privacy" className="hover:text-white transition-colors">
              [ Privacy Policy ]
            </Link>
            <Link to="/terms" className="hover:text-white transition-colors">
              [ Terms of Service ]
            </Link>
            <Link to="/grievance" className="hover:text-white transition-colors">
              [ Grievance ]
            </Link>
            <Link to="/login" className="text-[#FF4455] hover:text-white transition-colors">
              [ Sign in ]
            </Link>
          </div>
        </div>

        {/* Middle: Full Non-Affiliation Disclaimer Box */}
        <div className="rounded-2xl p-5 bg-white/[0.03] border border-white/[0.08] text-xs font-sans text-[#9A9AA8] leading-relaxed space-y-2">
          <div className="font-mono text-[11px] uppercase font-bold text-white tracking-wider">
            // Non-Affiliation Notice
          </div>
          <p>
            {COPY.disclaimer.full}
          </p>
        </div>

        {/* Bottom Row: Build Stamp, Health Status & FX Toggle */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs font-mono text-[#9A9AA8] pt-2">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#30D158]" />
            <span>BUILD v1.0 · ONLINE</span>
          </div>

          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={handleFxToggle}
              className="hover:text-white transition-colors cursor-pointer flex items-center gap-1.5"
            >
              <span>FX:</span>
              <span className={`font-bold ${fx ? 'text-[#30D158]' : 'text-[#E5202F]'}`}>
                {fx ? 'ON' : 'OFF'}
              </span>
            </button>

            <span>&copy; {new Date().getFullYear()} AtriaFiles</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
