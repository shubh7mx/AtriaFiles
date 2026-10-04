import React, { useState } from 'react';
import {
  MessageSquare,
  Flame,
  Users,
  MessageCircle,
} from 'lucide-react';
import { type LaunchFeatureFlags } from '@atrifiles/shared';

export interface FeaturesFilesSectionProps {
  flags?: Partial<LaunchFeatureFlags>;
}

export const FeaturesFilesSection: React.FC<FeaturesFilesSectionProps> = () => {
  const [redactedState, setRedactedState] = useState<Record<string, boolean>>({});

  const toggleRedact = (id: string) => {
    setRedactedState((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const featureCards = [
    {
      fileId: 'FILE_001',
      title: 'General Lounge',
      status: 'OPEN',
      icon: MessageSquare,
      summary: 'Campus-wide real-time public discussion rooms.',
      exampleText: 'Has anyone started the assignment for System Software yet?',
      exampleAuthor: '@RedFox42',
      tag: 'EXAMPLE',
      enabled: true,
    },
    {
      fileId: 'FILE_002',
      title: 'Brutal Feedback',
      status: 'OPEN',
      icon: Flame,
      summary: 'Constructive campus feedback and transparent discussions.',
      exampleText: 'The canteen juice stall genuinely needs a digital queue during rush hours.',
      exampleAuthor: '@ShadowWolf12',
      tag: 'EXAMPLE',
      enabled: true,
    },
    {
      fileId: 'FILE_003',
      title: 'Confessions Feed',
      status: 'OPEN',
      icon: MessageCircle,
      summary: 'Anonymous campus thoughts and stories with threaded comments.',
      exampleText: 'Shoutout to the library staff who helped me find the reference books for exams.',
      isConfession: true,
      tag: 'EXAMPLE',
      enabled: true,
    },
    {
      fileId: 'FILE_004',
      title: 'Project Collab',
      status: 'OPEN',
      icon: Users,
      summary: 'Find teammates for hackathons, study squads, and side projects.',
      exampleText: 'Looking for 1 frontend teammate with React skills for the upcoming 24h hackathon.',
      exampleAuthor: '@SkyEagle88',
      tag: 'EXAMPLE',
      enabled: true,
    },
  ];

  return (
    <section id="files" className="py-20 text-left select-none relative scroll-mt-20">
      <div className="max-w-[1120px] mx-auto px-4 md:px-6 lg:px-8">
        {/* Section Header */}
        <div className="flex flex-col gap-2 mb-12">
          <span className="text-xs font-mono text-[#9A9AA8]">
            <span className="text-[#E5202F] font-bold mr-1.5">//</span>
            what&apos;s inside
          </span>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white font-sans tracking-tight uppercase">
            THE FILES
          </h2>
          <p className="text-sm font-mono text-[#9A9AA8]">
            No names. Just handles.
          </p>
        </div>

        {/* Feature Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {featureCards.map((card) => {
            const Icon = card.icon;
            const isRedacted = redactedState[card.fileId] ?? false;

            return (
              <div
                key={card.fileId}
                className="rounded-2xl p-6 bg-white/[0.04] hover:bg-white/[0.06] border border-white/[0.12] hover:border-white/[0.2] transition-all relative flex flex-col justify-between group shadow-lg"
              >
                {/* Accent Hairline Highlight */}
                <div className="absolute top-0 left-6 right-6 h-[2px] bg-gradient-to-r from-transparent via-[#E5202F] to-transparent opacity-80" />

                <div>
                  {/* File Metadata Header */}
                  <div className="flex items-center justify-between font-mono text-xs mb-4">
                    <div className="flex items-center gap-2 text-[#9A9AA8]">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#30D158]" />
                      <span className="font-bold text-white tracking-wider">{card.fileId}</span>
                      <span>·</span>
                      <span className="text-[#30D158] font-bold">{card.status}</span>
                    </div>

                    <div className="w-8 h-8 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-[#FF4455]">
                      <Icon className="w-4 h-4" />
                    </div>
                  </div>

                  <h3 className="text-xl font-bold text-white font-sans mb-1.5">
                    {card.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#9A9AA8] font-sans mb-6 leading-relaxed">
                    {card.summary}
                  </p>
                </div>

                {/* Harmless Sample Preview Box */}
                <div className="p-3.5 rounded-xl bg-[#07070A]/80 border border-white/5 space-y-1.5">
                  <div className="flex items-center justify-between text-[10px] font-mono">
                    <span className="text-[#FF4455] font-bold uppercase tracking-wider">{card.tag}</span>
                    {card.exampleAuthor && <span className="text-[#9A9AA8]">{card.exampleAuthor}</span>}
                  </div>

                  <p className="text-xs text-[#ECECF1] font-sans leading-relaxed">
                    {card.isConfession ? (
                      <>
                        &ldquo;{card.exampleText.slice(0, 48)}{' '}
                        <span
                          onClick={() => toggleRedact(card.fileId)}
                          onMouseEnter={() => setRedactedState((p) => ({ ...p, [card.fileId]: true }))}
                          onMouseLeave={() => setRedactedState((p) => ({ ...p, [card.fileId]: false }))}
                          className={`inline-block px-1 rounded transition-all cursor-pointer font-mono text-xs ${
                            isRedacted
                              ? 'bg-[#FF4455]/20 text-[#FF4455] border border-[#FF4455]/30'
                              : 'bg-white/20 text-transparent select-none'
                          }`}
                        >
                          reference books for exams
                        </span>
                        .&rdquo;
                      </>
                    ) : (
                      <>&ldquo;{card.exampleText}&rdquo;</>
                    )}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
