import React from 'react';
import { Mail, User, ShieldCheck } from 'lucide-react';

export const HowItWorksSection: React.FC = () => {
  const steps = [
    {
      stepNumber: '01',
      title: 'Verify with College Email',
      description: 'Enter your official @atria.edu email. A 6-digit one-time code verifies you are an active campus member.',
      icon: Mail,
    },
    {
      stepNumber: '02',
      title: 'Get a Random Handle',
      description: 'The system assigns a random pseudonym and deterministic avatar. Your raw email address is never stored.',
      icon: User,
    },
    {
      stepNumber: '03',
      title: 'Post with Your Handle',
      description: 'Participate in campus chat rooms, join project squads, or submit anonymous confessions safely.',
      icon: ShieldCheck,
    },
  ];

  return (
    <section id="how-it-works" className="py-20 text-left select-none relative scroll-mt-20">
      <div className="max-w-[1120px] mx-auto px-4 md:px-6 lg:px-8">
        {/* Section Header */}
        <div className="flex flex-col gap-2 mb-12">
          <span className="text-xs font-mono text-[#9A9AA8]">
            <span className="text-[#E5202F] font-bold mr-1.5">//</span>
            how it works
          </span>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white font-sans tracking-tight uppercase">
            HOW IT WORKS
          </h2>
          <p className="text-sm font-mono text-[#9A9AA8]">
            Three steps from verification to participation.
          </p>
        </div>

        {/* Steps Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 relative">
          {steps.map((step) => {
            const Icon = step.icon;
            return (
              <div
                key={step.stepNumber}
                className="rounded-2xl p-6 bg-white/[0.04] border border-white/[0.12] flex flex-col justify-between relative group shadow-md"
              >
                {/* Top Number & Icon */}
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <span className="font-mono text-xl font-bold text-[#FF4455]">
                      {step.stepNumber}
                    </span>
                    <div className="w-8 h-8 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-[#9A9AA8]">
                      <Icon className="w-4 h-4" />
                    </div>
                  </div>

                  <h3 className="text-lg font-bold text-white font-sans mb-2">
                    {step.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#9A9AA8] font-sans leading-relaxed">
                    {step.description}
                  </p>
                </div>

                <div className="pt-4 mt-6 border-t border-white/5 font-mono text-[11px] text-[#9A9AA8]">
                  [ STEP_{step.stepNumber} · VERIFIED ]
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
