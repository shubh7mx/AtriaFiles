import React, { useState, useEffect, useRef } from 'react';

export type LoaderVariant = 'boot' | 'page' | 'inline' | 'button';
export type LoaderSize = 'sm' | 'md' | 'lg' | number;

export interface LoaderProps {
  variant?: LoaderVariant;
  size?: LoaderSize;
  label?: string;
  className?: string;
  forceShow?: boolean;
  reducedMotion?: boolean;
  liteMode?: boolean;
}

const BOOT_STATUS_LINES = [
  'Opening archive.',
  'Checking your clearance.',
  'Sorting files.',
  'Almost in.',
];

/**
 * Custom AtriaFiles Archive Loader
 * Pure inline SVG & CSS keyframes (<3KB, GPU transform/opacity only).
 * Handles 200ms delay to prevent fast-load flashes and 450ms minimum display hold to prevent jitter.
 */
export const Loader: React.FC<LoaderProps> = ({
  variant = 'page',
  size,
  label,
  className = '',
  forceShow = false,
  reducedMotion: propReducedMotion,
  liteMode: propLiteMode,
}) => {
  const [shouldRender, setShouldRender] = useState(forceShow);
  const [isExiting, setIsExiting] = useState(false);
  const [statusIdx, setStatusIdx] = useState(0);
  const [typedChars, setTypedChars] = useState(0);
  const [caretBlinks, setCaretBlinks] = useState(0);

  const shownTimestampRef = useRef<number | null>(forceShow ? Date.now() : null);
  const fullText = 'AtriaFiles/';

  // System capability checks
  const isReducedMotion =
    propReducedMotion ??
    (typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const isLiteMode =
    propLiteMode ??
    (typeof document !== 'undefined' &&
      document.documentElement.getAttribute('data-perf') === 'lite');

  // 200ms delay & 450ms minimum hold timing rule
  useEffect(() => {
    if (forceShow) {
      setShouldRender(true);
      shownTimestampRef.current = Date.now();
      return undefined;
    }

    const timer = setTimeout(() => {
      shownTimestampRef.current = Date.now();
      setShouldRender(true);
    }, 200);

    return () => {
      clearTimeout(timer);
      if (shownTimestampRef.current) {
        const elapsed = Date.now() - shownTimestampRef.current;
        if (elapsed < 450) {
          // Delay unmount until 450ms min threshold has passed
          setIsExiting(true);
          setTimeout(() => {
            setShouldRender(false);
            setIsExiting(false);
          }, 450 - elapsed + 180);
        }
      }
    };
  }, [forceShow]);

  // Boot typewriter effect & status cycling
  useEffect(() => {
    if (variant !== 'boot' || !shouldRender) return;

    // Typewriter
    let charIdx = 0;
    const typeInterval = setInterval(() => {
      if (charIdx < fullText.length) {
        charIdx++;
        setTypedChars(charIdx);
      } else {
        clearInterval(typeInterval);
      }
    }, 80);

    // Caret 3 blinks
    const caretInterval = setInterval(() => {
      setCaretBlinks((prev) => {
        if (prev >= 6) {
          clearInterval(caretInterval);
          return prev;
        }
        return prev + 1;
      });
    }, 500);

    // 900ms status line cycle
    const statusInterval = setInterval(() => {
      setStatusIdx((prev) => (prev + 1) % BOOT_STATUS_LINES.length);
    }, 900);

    return () => {
      clearInterval(typeInterval);
      clearInterval(caretInterval);
      clearInterval(statusInterval);
    };
  }, [variant, shouldRender]);

  if (!shouldRender) return null;

  // Sizing normalization
  const resolvedSize =
    typeof size === 'number'
      ? size
      : size === 'sm'
        ? 20
        : size === 'lg'
          ? 64
          : variant === 'boot'
            ? 80
            : variant === 'page'
              ? 48
              : 20;

  // 1. INLINE / BUTTON VARIANT: Compact single file sheet flip
  if (variant === 'inline' || variant === 'button') {
    return (
      <div
        role="status"
        aria-live="polite"
        className={`inline-flex items-center justify-center gap-2 select-none ${
          isExiting ? 'opacity-0 filter blur-xs transition-all duration-180' : ''
        } ${className}`}
      >
        <span className="sr-only">{label || 'Loading'}</span>
        <svg
          width={resolvedSize}
          height={resolvedSize}
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="shrink-0"
        >
          {/* Base back document */}
          <rect
            x="4"
            y="3"
            width="16"
            height="18"
            rx="2.5"
            fill="#12121A"
            stroke="rgba(255,255,255,0.15)"
            strokeWidth="1.2"
          />
          {/* Red top corner / tag */}
          <path d="M14 3H17.5C18.88 3 20 4.12 20 5.5V8L14 3Z" fill="#E5202F" />
          {/* Animated flipping sheet */}
          <g className={isReducedMotion ? 'opacity-pulse' : 'archive-sheet-inline-flip'}>
            <rect
              x="6"
              y="5"
              width="12"
              height="14"
              rx="1.5"
              fill="#181822"
              stroke="#E5202F"
              strokeWidth="0.8"
            />
            {/* Faint redacted lines */}
            <line x1="8" y1="8" x2="14" y2="8" stroke="rgba(255,255,255,0.4)" strokeWidth="1" strokeLinecap="round" />
            <line x1="8" y1="11" x2="16" y2="11" stroke="rgba(255,255,255,0.2)" strokeWidth="1" strokeLinecap="round" />
            <line x1="8" y1="14" x2="12" y2="14" stroke="rgba(255,255,255,0.2)" strokeWidth="1" strokeLinecap="round" />
          </g>
        </svg>
        {label && <span className="text-xs font-mono text-[#8E8E9A]">{label}</span>}
      </div>
    );
  }

  // 2. PAGE VARIANT: Centered 48px folder + status line inside parent content area
  if (variant === 'page') {
    return (
      <div
        role="status"
        aria-live="polite"
        className={`w-full py-12 flex flex-col items-center justify-center gap-3 select-none ${
          isExiting ? 'opacity-0 filter blur-xs transition-all duration-180' : ''
        } ${className}`}
      >
        <span className="sr-only">{label || 'Loading content'}</span>
        <ArchiveFolderSvg
          size={resolvedSize}
          isReducedMotion={isReducedMotion}
          isLiteMode={isLiteMode}
        />
        <div className="text-xs font-mono text-[#8E8E9A] flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-[#E5202F] animate-pulse" />
          <span>{label || 'Accessing archive records...'}</span>
        </div>
      </div>
    );
  }

  // 3. BOOT VARIANT: Full-screen vault experience
  return (
    <div
      role="status"
      aria-live="polite"
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#07070A] text-white select-none ${
        isExiting ? 'opacity-0 filter blur-xs transition-all duration-180 pointer-events-none' : ''
      } ${className}`}
    >
      <span className="sr-only">AtriaFiles Boot Sequence Loading</span>

      <div className="flex flex-col items-center gap-6 max-w-sm px-6 text-center">
        {/* The Archive Folder */}
        <ArchiveFolderSvg
          size={resolvedSize}
          isReducedMotion={isReducedMotion}
          isLiteMode={isLiteMode}
        />

        {/* Filepath Wordmark + Blinking Caret */}
        <div className="flex items-center justify-center font-mono font-bold text-lg sm:text-xl tracking-wider text-white">
          <span>{fullText.slice(0, typedChars)}</span>
          <span
            className={`text-[#E5202F] ml-0.5 ${
              caretBlinks < 6 ? 'opacity-100' : 'opacity-0'
            } transition-opacity duration-100`}
          >
            _
          </span>
        </div>

        {/* Indeterminate Thin Red Progress Line */}
        <div className="w-48 h-0.5 bg-white/10 rounded-full overflow-hidden relative">
          <div
            className={`h-full bg-[#E5202F] shadow-[0_0_8px_#E5202F] rounded-full ${
              isReducedMotion ? 'w-full opacity-60' : 'archive-progress-line'
            }`}
          />
        </div>

        {/* Cycling Status Line */}
        <div className="text-xs font-mono text-[#8E8E9A] tracking-wide h-4 flex items-center justify-center">
          <span>{BOOT_STATUS_LINES[statusIdx]}</span>
        </div>
      </div>
    </div>
  );
};

interface ArchiveFolderSvgProps {
  size: number;
  isReducedMotion: boolean;
  isLiteMode: boolean;
}

const ArchiveFolderSvg: React.FC<ArchiveFolderSvgProps> = ({
  size,
  isReducedMotion,
  isLiteMode,
}) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0 overflow-visible"
    >
      <defs>
        {/* Red Stamp Gradient */}
        <linearGradient id="stampGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FF3B47" />
          <stop offset="100%" stopColor="#A3001A" />
        </linearGradient>
        {/* Soft Red Aura */}
        <filter id="folderRedGlow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="2" stdDeviation="4" floodColor="#E5202F" floodOpacity="0.25" />
        </filter>
      </defs>

      {/* 1. Back Folder Body (Near-Black with Red Tab) */}
      <path
        d="M12 28C12 24.6863 14.6863 22 18 22H32L38 28H62C65.3137 28 68 30.6863 68 34V62C68 65.3137 65.3137 68 62 68H18C14.6863 68 12 65.3137 12 62V28Z"
        fill="#0D0D14"
        stroke="rgba(255,255,255,0.12)"
        strokeWidth="1.5"
      />
      {/* Crimson Tab Accent */}
      <path
        d="M18 22H32L36 28H14L18 22Z"
        fill="#E5202F"
      />

      {/* 2. Three Internal File Sheets Fan-out */}
      {/* Sheet 3 (Back-left tilt) */}
      <g
        className={
          isReducedMotion
            ? 'opacity-pulse'
            : isLiteMode
              ? 'archive-sheet-back-lite'
              : 'archive-sheet-back'
        }
      >
        <rect
          x="20"
          y="26"
          width="40"
          height="32"
          rx="2.5"
          fill="#14141E"
          stroke="rgba(255,255,255,0.1)"
          strokeWidth="1"
        />
        <line x1="26" y1="33" x2="48" y2="33" stroke="rgba(255,255,255,0.25)" strokeWidth="1.5" strokeLinecap="round" />
        <line x1="26" y1="38" x2="54" y2="38" stroke="rgba(255,255,255,0.15)" strokeWidth="1.5" strokeLinecap="round" />
      </g>

      {/* Sheet 2 (Middle-right tilt) */}
      <g
        className={
          isReducedMotion
            ? 'opacity-pulse'
            : isLiteMode
              ? 'archive-sheet-mid-lite'
              : 'archive-sheet-mid'
        }
      >
        <rect
          x="20"
          y="28"
          width="40"
          height="32"
          rx="2.5"
          fill="#181824"
          stroke="rgba(255,255,255,0.15)"
          strokeWidth="1"
        />
        <line x1="26" y1="35" x2="42" y2="35" stroke="rgba(255,255,255,0.3)" strokeWidth="1.5" strokeLinecap="round" />
        <line x1="26" y1="40" x2="52" y2="40" stroke="rgba(255,255,255,0.2)" strokeWidth="1.5" strokeLinecap="round" />
        <line x1="26" y1="45" x2="38" y2="45" stroke="rgba(255,255,255,0.15)" strokeWidth="1.5" strokeLinecap="round" />
      </g>

      {/* Sheet 1 (Front main sheet with red stamp) */}
      <g
        className={
          isReducedMotion
            ? 'opacity-pulse'
            : isLiteMode
              ? 'archive-sheet-front-lite'
              : 'archive-sheet-front'
        }
      >
        <rect
          x="20"
          y="30"
          width="40"
          height="32"
          rx="2.5"
          fill="#1E1E2C"
          stroke="rgba(255,255,255,0.25)"
          strokeWidth="1.2"
        />
        {/* Redacted Bar Lines */}
        <line x1="26" y1="37" x2="50" y2="37" stroke="rgba(255,255,255,0.45)" strokeWidth="2" strokeLinecap="round" />
        <line x1="26" y1="43" x2="44" y2="43" stroke="rgba(255,255,255,0.25)" strokeWidth="1.5" strokeLinecap="round" />
        <line x1="26" y1="48" x2="54" y2="48" stroke="rgba(255,255,255,0.25)" strokeWidth="1.5" strokeLinecap="round" />
        <line x1="26" y1="53" x2="36" y2="53" stroke="rgba(255,255,255,0.2)" strokeWidth="1.5" strokeLinecap="round" />

        {/* Tiny Red Thumping Stamp */}
        <g className={isReducedMotion ? '' : 'archive-stamp-thump'}>
          <rect
            x="44"
            y="46"
            width="12"
            height="8"
            rx="1.5"
            fill="url(#stampGrad)"
            stroke="#FF5A66"
            strokeWidth="0.8"
            transform="rotate(-8 50 50)"
          />
          <text
            x="50"
            y="52"
            fill="#FFFFFF"
            fontSize="4"
            fontFamily="monospace"
            fontWeight="bold"
            textAnchor="middle"
            transform="rotate(-8 50 50)"
          >
            TOP
          </text>
        </g>
      </g>

      {/* 3. Front Folder Flap (Tilts open with 3D rotateX) */}
      <g
        className={
          isReducedMotion
            ? 'opacity-pulse'
            : isLiteMode
              ? 'archive-flap-lite'
              : 'archive-flap-3d'
        }
      >
        <path
          d="M12 40L16 68H64L68 40C68 36.6863 65.3137 34 62 34H18C14.6863 34 12 36.6863 12 40Z"
          fill="#101018"
          stroke="rgba(255,255,255,0.18)"
          strokeWidth="1.5"
        />
        {/* Subtle Edge Glow Highlight */}
        <line x1="16" y1="35" x2="64" y2="35" stroke="rgba(255,255,255,0.2)" strokeWidth="1" strokeLinecap="round" />
      </g>
    </svg>
  );
};
