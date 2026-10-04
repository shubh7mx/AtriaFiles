import React from 'react';

export interface StatusPanelProps {
  signupsEnabled?: boolean;
  className?: string;
}

export const StatusPanel: React.FC<StatusPanelProps> = ({
  signupsEnabled = true,
  className = '',
}) => {
  return (
    <div
      className={`rounded-2xl p-4 bg-[#121218]/80 border border-white/[0.12] shadow-[0_8px_24px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.1)] backdrop-blur-xl text-left select-none ${className}`}
    >
      {/* Title Header */}
      <div className="flex items-center justify-between pb-3 border-b border-white/[0.08] mb-3 font-mono">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-[#30D158] animate-pulse" />
          <span className="text-xs font-bold text-white tracking-wider">status.txt</span>
        </div>
        <span className="text-[10px] uppercase font-bold text-[#30D158] bg-[#30D158]/15 border border-[#30D158]/30 px-2 py-0.5 rounded-full">
          LIVE
        </span>
      </div>

      {/* Real Verification Matrix Lines */}
      <div className="space-y-2 font-mono text-xs">
        <div className="flex items-center justify-between">
          <span className="text-[#9A9AA8]">STATUS:</span>
          <span className={`font-bold ${signupsEnabled ? 'text-[#30D158]' : 'text-[#FFD60A]'}`}>
            {signupsEnabled ? 'OPEN' : 'PAUSED'}
          </span>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-[#9A9AA8]">ACCESS:</span>
          <span className="text-white font-medium">COLLEGE EMAIL</span>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-[#9A9AA8]">NAMES:</span>
          <span className="text-white font-medium">HANDLES ONLY</span>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-[#9A9AA8]">MODERATION:</span>
          <span className="text-[#30D158] font-bold">ON</span>
        </div>
      </div>
    </div>
  );
};
