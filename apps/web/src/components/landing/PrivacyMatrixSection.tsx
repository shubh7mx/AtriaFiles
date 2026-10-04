import React from 'react';
import { EyeOff, Eye } from 'lucide-react';

export const PrivacyMatrixSection: React.FC = () => {
  const staysHiddenItems = [
    'Your raw college email address (scrambled into an irreversible hash)',
    'Your university USN / roll number digits',
    'Your real name and direct identity in public rooms',
    'Confession author linkages and session tokens',
    'Voice audio streams (ephemeral WebRTC, never recorded)',
  ];

  const whatsVisibleItems = [
    'Your generated pseudonym handle (e.g. @RedFox42)',
    'Your generative terminal avatar',
    'Public chat messages and room contributions',
    'Approved anonymous confessions on the campus feed',
    'Squad applications you submit to project hosts',
  ];

  return (
    <section id="privacy" className="py-20 text-left select-none relative scroll-mt-20">
      <div className="max-w-[1120px] mx-auto px-4 md:px-6 lg:px-8">
        {/* Section Header */}
        <div className="flex flex-col gap-2 mb-12">
          <span className="text-xs font-mono text-[#9A9AA8]">
            <span className="text-[#E5202F] font-bold mr-1.5">//</span>
            privacy
          </span>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white font-sans tracking-tight uppercase">
            WHAT STAYS HIDDEN, WHAT DOESN&apos;T
          </h2>
          <p className="text-sm font-mono text-[#9A9AA8]">
            Honest boundaries between your identity and your campus activity.
          </p>
        </div>

        {/* Two Columns Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* 1. Stays Hidden Column */}
          <div className="rounded-2xl p-6 bg-white/[0.04] border border-white/[0.12] shadow-lg flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2.5 pb-4 mb-4 border-b border-white/[0.08]">
                <div className="w-8 h-8 rounded-xl bg-[#30D158]/15 border border-[#30D158]/30 flex items-center justify-center text-[#30D158]">
                  <EyeOff className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white font-sans">WHAT STAYS HIDDEN</h3>
                  <span className="text-[11px] font-mono text-[#30D158]">Protected at rest</span>
                </div>
              </div>

              <ul className="space-y-3 font-sans text-xs sm:text-sm text-[#ECECF1]">
                {staysHiddenItems.map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <span className="text-[#30D158] font-bold font-mono text-sm leading-none shrink-0 mt-0.5">
                      ✓
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="pt-4 mt-6 border-t border-white/5 font-mono text-[11px] text-[#9A9AA8]">
              [ FACT_SET_01 · VERIFIED ]
            </div>
          </div>

          {/* 2. What's Visible Column */}
          <div className="rounded-2xl p-6 bg-white/[0.04] border border-white/[0.12] shadow-lg flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2.5 pb-4 mb-4 border-b border-white/[0.08]">
                <div className="w-8 h-8 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-[#9A9AA8]">
                  <Eye className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white font-sans">WHAT IS VISIBLE</h3>
                  <span className="text-[11px] font-mono text-[#9A9AA8]">Public community spaces</span>
                </div>
              </div>

              <ul className="space-y-3 font-sans text-xs sm:text-sm text-[#ECECF1]">
                {whatsVisibleItems.map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <span className="text-[#9A9AA8] font-bold font-mono text-sm leading-none shrink-0 mt-0.5">
                      •
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="pt-4 mt-6 border-t border-white/5 font-mono text-[11px] text-[#9A9AA8]">
              [ FACT_SET_02 · VERIFIED ]
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
