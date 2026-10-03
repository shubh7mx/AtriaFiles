import React, { useState, useEffect } from 'react';
import { evaluateCapabilities, initPerfObserver, type PerfCapabilities } from '../../lib/perf';
import { Activity, AlertTriangle, Zap, ZapOff } from 'lucide-react';

/**
 * Dev-only performance & capability debug badge.
 * Displays runtime detection flags:
 * - prefersReducedMotion
 * - prefersReducedTransparency
 * - isLite
 * - hardwareConcurrency
 * - deviceMemory
 * - OS warning if reduce-motion active while overridden by ?motion=on
 */
export const DebugBadge: React.FC = () => {
  const [caps, setCaps] = useState<PerfCapabilities>(() => evaluateCapabilities());
  const [isExpanded, setIsExpanded] = useState(false);

  // Check ?debug=1 parameter or sessionStorage
  const [isDebugEnabled] = useState(() => {
    if (typeof window === 'undefined') return false;
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('debug') === '1') {
      sessionStorage.setItem('atria_debug_mode', 'true');
      return true;
    }
    return sessionStorage.getItem('atria_debug_mode') === 'true';
  });

  useEffect(() => {
    return initPerfObserver((updated) => {
      setCaps(updated);
    });
  }, []);

  // Hidden in production builds or when ?debug=1 is not active
  if (!(import.meta as unknown as { env?: { DEV?: boolean } }).env?.DEV || !isDebugEnabled) {
    return null;
  }

  const toggleForceMotion = (enable: boolean) => {
    sessionStorage.setItem('atria_force_motion', enable ? 'true' : 'false');
    const updated = evaluateCapabilities();
    setCaps(updated);
  };

  const clearOverride = () => {
    sessionStorage.removeItem('atria_force_motion');
    const updated = evaluateCapabilities();
    setCaps(updated);
  };

  return (
    <div className="fixed top-3 right-3 z-50 font-mono text-xs select-none" data-meta="true">
      {!isExpanded ? (
        <button
          type="button"
          onClick={() => setIsExpanded(true)}
          className="px-2.5 py-1 rounded-full bg-[#121218]/90 border border-white/20 text-white shadow-xl flex items-center gap-1.5 hover:bg-white/10 transition-all cursor-pointer backdrop-blur-md"
        >
          <Activity className="w-3 h-3 text-[#30D158]" />
          <span>PERF {caps.isLite ? '⚠️ LITE' : '⚡ OK'}</span>
          {caps.isMotionForced && (
            <span className="text-[#FFD60A] font-bold">(!)</span>
          )}
        </button>
      ) : (
        <div className="w-72 p-3 rounded-2xl bg-[#0D0D12]/95 border border-white/20 shadow-2xl backdrop-blur-xl space-y-2.5 animate-in zoom-in-95 duration-100 text-left">
          <div className="flex items-center justify-between pb-1.5 border-b border-white/10">
            <span className="font-bold text-white flex items-center gap-1">
              <Activity className="w-3.5 h-3.5 text-[#30D158]" />
              PERF MONITOR
            </span>
            <button
              type="button"
              onClick={() => setIsExpanded(false)}
              className="text-[#8E8E9A] hover:text-white px-1"
            >
              ✕
            </button>
          </div>

          {/* OS reduce-motion override warning */}
          {caps.isMotionForced && (
            <div className="p-2 rounded bg-[#FFD60A]/15 border border-[#FFD60A]/30 text-[#FFD60A] text-xs flex items-start gap-1.5 leading-tight">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              <span>
                OS Reduce Motion is ON, but overridden to force animations for testing.
              </span>
            </div>
          )}

          <div className="space-y-1 text-xs">
            <div className="flex justify-between">
              <span className="text-[#8E8E9A]">Lite Mode:</span>
              <span className={caps.isLite ? 'text-[#FFD60A] font-bold' : 'text-[#30D158]'}>
                {caps.isLite ? 'ACTIVE' : 'OFF'}
              </span>
            </div>

            <div className="flex justify-between">
              <span className="text-[#8E8E9A]">OS Reduce Motion:</span>
              <span className={caps.prefersReducedMotion ? 'text-[#FFD60A]' : 'text-white/80'}>
                {caps.prefersReducedMotion ? 'TRUE' : 'FALSE'}
              </span>
            </div>

            <div className="flex justify-between">
              <span className="text-[#8E8E9A]">OS Reduce Transparency:</span>
              <span className={caps.prefersReducedTransparency ? 'text-[#FFD60A]' : 'text-white/80'}>
                {caps.prefersReducedTransparency ? 'TRUE' : 'FALSE'}
              </span>
            </div>

            <div className="flex justify-between">
              <span className="text-[#8E8E9A]">CPU Cores:</span>
              <span className="text-white/80">{caps.hardwareConcurrency}</span>
            </div>

            {caps.deviceMemory && (
              <div className="flex justify-between">
                <span className="text-[#8E8E9A]">Device RAM:</span>
                <span className="text-white/80">~{caps.deviceMemory} GB</span>
              </div>
            )}

            <div className="flex justify-between">
              <span className="text-[#8E8E9A]">Effective FPS Cap:</span>
              <span className="text-white/80">{caps.isLite ? '30 FPS' : '60 FPS'}</span>
            </div>
          </div>

          {/* Motion Override Controls */}
          <div className="pt-2 border-t border-white/10 space-y-1.5">
            <div className="text-[#8E8E9A] text-xs font-semibold">TEST OVERRIDES:</div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => toggleForceMotion(true)}
                className="flex-1 px-2 py-1 rounded bg-[#E5202F]/20 hover:bg-[#E5202F]/30 border border-[#E5202F]/40 text-[#FF5A66] text-xs font-bold flex items-center justify-center gap-1"
              >
                <Zap className="w-3 h-3" />
                Force Motion
              </button>
              <button
                type="button"
                onClick={() => toggleForceMotion(false)}
                className="flex-1 px-2 py-1 rounded bg-white/[0.05] hover:bg-white/10 border border-white/10 text-[#8E8E9A] text-xs flex items-center justify-center gap-1"
              >
                <ZapOff className="w-3 h-3" />
                Kill Motion
              </button>
              <button
                type="button"
                onClick={clearOverride}
                className="px-2 py-1 rounded bg-white/[0.05] hover:text-white border border-white/10 text-xs"
              >
                Reset
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
