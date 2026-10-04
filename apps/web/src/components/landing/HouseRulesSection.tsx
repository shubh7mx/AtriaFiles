import React from 'react';
import { Shield, HeartHandshake, Eye, AlertOctagon } from 'lucide-react';

export const HouseRulesSection: React.FC = () => {
  const rules = [
    {
      num: 'RULE_01',
      title: 'Zero Harassment',
      summary: 'No personal attacks, target harassment, hate speech, or malicious doxxing attempts.',
      icon: Shield,
    },
    {
      num: 'RULE_02',
      title: 'Constructive Tone',
      summary: 'Keep criticism constructive and focused on issues, campus services, or ideas.',
      icon: HeartHandshake,
    },
    {
      num: 'RULE_03',
      title: 'No Real Contact Leaks',
      summary: 'Do not post personal phone numbers, private handles, or unauthorized personal info.',
      icon: Eye,
    },
    {
      num: 'RULE_04',
      title: 'Active Moderation',
      summary: 'Automated filters and moderators review reports to maintain campus safety standards.',
      icon: AlertOctagon,
    },
  ];

  return (
    <section id="rules" className="py-20 text-left select-none relative scroll-mt-20">
      <div className="max-w-[1120px] mx-auto px-4 md:px-6 lg:px-8">
        {/* Section Header */}
        <div className="flex flex-col gap-2 mb-12">
          <span className="text-xs font-mono text-[#9A9AA8]">
            <span className="text-[#E5202F] font-bold mr-1.5">//</span>
            house rules
          </span>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white font-sans tracking-tight uppercase">
            HOUSE RULES
          </h2>
          <p className="text-sm font-mono text-[#9A9AA8]">
            Safety standards for authenticated student members.
          </p>
        </div>

        {/* 4 Cards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {rules.map((rule) => {
            const Icon = rule.icon;
            return (
              <div
                key={rule.num}
                className="rounded-2xl p-5 bg-white/[0.04] border border-white/[0.12] flex flex-col justify-between shadow-md"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-[11px] font-mono text-[#FF4455] font-bold">
                      {rule.num}
                    </span>
                    <Icon className="w-4 h-4 text-[#9A9AA8]" />
                  </div>

                  <h3 className="text-base font-bold text-white font-sans mb-1.5">
                    {rule.title}
                  </h3>
                  <p className="text-xs text-[#9A9AA8] font-sans leading-relaxed">
                    {rule.summary}
                  </p>
                </div>

                <div className="pt-3 mt-4 border-t border-white/5 font-mono text-[10px] text-[#9A9AA8]">
                  [ ENFORCED ]
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
