import React, { useState } from 'react';
import { Avatar } from '../ui';
import { StatusPanel } from './StatusPanel';

export interface SampleCardStackProps {
  signupsEnabled?: boolean;
}

export const SampleCardStack: React.FC<SampleCardStackProps> = ({ signupsEnabled = true }) => {
  const [isRedactedHovered, setIsRedactedHovered] = useState(false);

  return (
    <div className="relative w-full max-w-md mx-auto flex flex-col gap-3.5 select-none text-left">
      {/* 1. Status.txt Live Panel */}
      <StatusPanel signupsEnabled={signupsEnabled} />

      {/* 2. Sample Confession Card with Redaction Reveal */}
      <div className="rounded-2xl p-4 bg-[#121218]/80 border border-white/[0.12] shadow-[0_8px_24px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.1)] backdrop-blur-xl relative group">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-mono font-bold uppercase text-[#FF4455] bg-[#FF4455]/15 border border-[#FF4455]/30 px-2 py-0.5 rounded-full">
              EXAMPLE
            </span>
            <span className="text-[11px] font-mono text-[#9A9AA8]">#1042 · Crush</span>
          </div>
          <span className="text-[10px] font-mono text-[#9A9AA8]">Just now</span>
        </div>

        <p className="text-xs sm:text-sm text-[#ECECF1] leading-relaxed font-sans mb-3">
          &ldquo;Whoever was playing the acoustic guitar near the quad during lunch, you made my entire day.{' '}
          <span
            onMouseEnter={() => setIsRedactedHovered(true)}
            onMouseLeave={() => setIsRedactedHovered(false)}
            onClick={() => setIsRedactedHovered(!isRedactedHovered)}
            className={`inline-block px-1.5 py-0.5 rounded transition-all cursor-pointer font-mono text-xs ${
              isRedactedHovered
                ? 'bg-[#FF4455]/20 text-[#FF4455] border border-[#FF4455]/40'
                : 'bg-white/20 text-transparent select-none'
            }`}
          >
            Please play again tomorrow
          </span>
          &rdquo;
        </p>

        <div className="flex items-center justify-between pt-2 border-t border-white/[0.06] text-xs text-[#9A9AA8]">
          <span className="font-mono text-[11px] text-[#30D158] font-bold">▲ 42 Upvotes</span>
          <span className="font-mono text-[11px]">8 comments</span>
        </div>
      </div>

      {/* 3. Sample Chat Row with Member Avatar & Live Typing Indicator */}
      <div className="rounded-2xl p-4 bg-[#121218]/80 border border-white/[0.12] shadow-[0_8px_24px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.1)] backdrop-blur-xl">
        <div className="flex items-center justify-between mb-2.5">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-mono font-bold uppercase text-[#9A9AA8] bg-white/5 border border-white/10 px-2 py-0.5 rounded-full">
              GENERAL LOUNGE
            </span>
          </div>
          <span className="text-[10px] font-mono text-[#30D158] flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-[#30D158] animate-pulse" />
            Active
          </span>
        </div>

        {/* Member Profile Row */}
        <div className="flex items-start gap-3">
          <Avatar name="EchoFalcon9" size="sm" />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-white font-sans">@EchoFalcon9</span>
              <span className="text-[10px] text-[#9A9AA8] font-sans">Member</span>
            </div>
            <p className="text-xs text-[#ECECF1] font-sans mt-0.5">
              Is the library discussion floor open till 9 PM during exams?
            </p>
          </div>
        </div>

        {/* Live Typing Indicator */}
        <div className="flex items-center gap-1.5 mt-3 pt-2 border-t border-white/[0.06] text-[11px] font-mono text-[#9A9AA8]">
          <span className="text-xs">💬</span>
          <span>@NeonTiger4 is typing</span>
          <span className="inline-flex gap-0.5">
            <span className="w-1 h-1 rounded-full bg-[#9A9AA8] animate-bounce" />
            <span className="w-1 h-1 rounded-full bg-[#9A9AA8] animate-bounce [animation-delay:0.2s]" />
            <span className="w-1 h-1 rounded-full bg-[#9A9AA8] animate-bounce [animation-delay:0.4s]" />
          </span>
        </div>
      </div>
    </div>
  );
};
