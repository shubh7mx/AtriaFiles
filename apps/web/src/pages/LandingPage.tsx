import React, { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Shield,
  Check,
  Flame,
  MessageSquare,
  Users,
  Sparkles,
} from 'lucide-react';
import {
  Button,
  AmbientBackground,
  GlowCard,
  Eyebrow,
  Avatar,
} from '../components/ui';
import { useAuth } from '../lib/auth';
import { COPY } from '../content/copy';
import '../landing-styles.css';

export function LandingPage() {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();

  // Pointer parallax for the hero pass card
  const [rotate, setRotate] = useState({ x: 0, y: 0 });
  const cardContainerRef = useRef<HTMLDivElement>(null);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!cardContainerRef.current) return;
    const rect = cardContainerRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left - rect.width / 2;
    const y = e.clientY - rect.top - rect.height / 2;
    setRotate({
      x: -y / 18,
      y: x / 18,
    });
  };

  const handleMouseLeave = () => {
    setRotate({ x: 0, y: 0 });
  };

  return (
    <div className="relative min-h-screen text-[#ECECF1] font-sans selection:bg-[#E5202F]/30 selection:text-white pb-16">
      {/* Ambient Red Atmosphere */}
      <AmbientBackground intensity="high" />

      {/* 1. Hero Section */}
      <section className="pt-12 pb-16 md:pt-20 md:pb-24">
        <div className="max-w-[1120px] mx-auto px-4 md:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">
            {/* Left Column (7 cols): Claims & CTA */}
            <div className="lg:col-span-7 flex flex-col gap-6 text-left">
              {/* Eyebrow */}
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.04] border border-white/10 w-fit">
                <span className="w-1.5 h-1.5 rounded-full bg-[#E5202F]" />
                <Eyebrow>{COPY.landing.eyebrow}</Eyebrow>
              </div>

              {/* Headline */}
              <h1 className="text-4xl sm:text-5xl md:text-6xl font-bold font-sans tracking-tight text-white leading-[1.08]">
                {COPY.landing.headline}
              </h1>

              {/* Subline */}
              <div className="flex flex-col gap-2 font-sans">
                <p className="text-[#ECECF1] text-lg sm:text-xl font-medium leading-relaxed">
                  {COPY.landing.subline}
                </p>
                <p className="text-[#8E8E9A] text-xs sm:text-sm leading-relaxed">
                  {COPY.landing.mutedNotice}
                </p>
              </div>

              {/* CTA Row */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 pt-2">
                <Button
                  variant="primary"
                  size="lg"
                  rightIcon={<ArrowRight className="w-4 h-4" />}
                  labelShort="Sign In"
                  onClick={() => navigate(isAuthenticated ? '/home' : '/login')}
                  className="shadow-[0_0_24px_rgba(229,32,47,0.4)] h-13"
                >
                  {COPY.landing.primaryCta}
                </Button>

                <Button
                  variant="secondary"
                  size="lg"
                  onClick={() => navigate('/rules')}
                  className="h-13"
                >
                  {COPY.landing.secondaryCta}
                </Button>
              </div>
            </div>

            {/* Right Column (5 cols): Layered Access Pass Hero Visual */}
            <div
              ref={cardContainerRef}
              onMouseMove={handleMouseMove}
              onMouseLeave={handleMouseLeave}
              className="lg:col-span-5 relative flex justify-center items-center py-6"
              style={{ perspective: 1000 }}
            >
              {/* Strong Red Ambient Halo (Core glow 35% alpha) */}
              <div className="absolute inset-0 bg-[#E5202F]/35 blur-3xl rounded-full pointer-events-none transform scale-75" />

              {/* Parallax Container */}
              <div
                className="relative w-full max-w-sm flex flex-col gap-3.5 transition-transform duration-200 ease-out"
                style={{
                  transform: `rotateX(${rotate.x}deg) rotateY(${rotate.y}deg)`,
                  transformStyle: 'preserve-3d',
                }}
              >
                {/* 1. Main Enclave Access Pass Card */}
                <GlowCard intensity="high" className="p-5 text-left relative z-20 shadow-[0_16px_40px_rgba(0,0,0,0.8),0_0_24px_rgba(229,32,47,0.2)]">
                  <div className="flex items-center justify-between pb-3 mb-3 border-b border-white/10">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#E5202F]" />
                      <span className="text-xs font-sans uppercase tracking-[0.06em] text-[#8E8E9A] font-semibold">
                        STUDENT PASS
                      </span>
                    </div>
                    <span className="text-[10px] font-sans font-semibold uppercase tracking-[0.06em] text-[#30D158] px-2 py-0.5 rounded bg-[#30D158]/10 border border-[#30D158]/20">
                      VERIFIED
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    <Avatar name="CrimsonFox" size="md" />
                    <div className="truncate">
                      <div className="text-sm font-bold text-white font-sans">
                        @CrimsonFox
                      </div>
                      <div className="text-[11px] font-sans text-[#8E8E9A]">
                        2024 · Computer Science
                      </div>
                    </div>
                  </div>
                </GlowCard>

                {/* 2. Layered Sample Confession Snippet Card */}
                <GlowCard intensity="medium" className="p-4 text-left relative z-10 -mt-2 ml-4 bg-[#121218]/90 backdrop-blur-md border border-white/10 shadow-[0_12px_32px_rgba(0,0,0,0.7)]">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-sans text-[#E5202F] font-semibold">
                      Confession #0412
                    </span>
                    <span className="text-[10px] font-sans text-[#8E8E9A] uppercase">
                      Example
                    </span>
                  </div>
                  <p className="text-xs text-[#ECECF1] font-sans leading-relaxed">
                    &ldquo;Third floor lab has the fastest Wi-Fi during lunch breaks.&rdquo;
                  </p>
                </GlowCard>

                {/* 3. Layered Live Chat Bubble with Typing Indicator */}
                <div className="p-3.5 rounded-2xl bg-black/60 border border-white/10 backdrop-blur-md text-left flex items-center justify-between gap-3 text-xs shadow-lg ml-8 -mt-2">
                  <div className="flex items-center gap-2 truncate">
                    <span className="w-2 h-2 rounded-full bg-[#E5202F] shrink-0" />
                    <span className="text-white font-medium truncate font-sans">
                      #General Lounge
                    </span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0 px-2 py-1 rounded bg-white/5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#8E8E9A] animate-bounce" style={{ animationDelay: '0ms' }} />
                    <span className="w-1.5 h-1.5 rounded-full bg-[#8E8E9A] animate-bounce" style={{ animationDelay: '150ms' }} />
                    <span className="w-1.5 h-1.5 rounded-full bg-[#8E8E9A] animate-bounce" style={{ animationDelay: '300ms' }} />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Bento: What's inside (7/5 and 5/7 Grid Layout with Equal Heights) */}
      <section id="what-is-inside" className="py-16 bg-white/[0.01] border-y border-white/5">
        <div className="max-w-[1120px] mx-auto px-4 md:px-6 lg:px-8">
          <div className="text-left max-w-2xl mb-10 flex flex-col gap-2">
            <Eyebrow>SPACES</Eyebrow>
            <h2 className="text-2xl sm:text-3xl font-bold font-sans text-white">
              {COPY.landing.whatsInside.title}
            </h2>
            <p className="text-[#8E8E9A] text-sm sm:text-base">
              {COPY.landing.whatsInside.subtitle}
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Row 1: 7 cols (Confessions) / 5 cols (Campus Rooms) */}
            <div className="lg:col-span-7 flex">
              <GlowCard intensity="low" className="p-6 text-left flex flex-col justify-between gap-6 w-full">
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Flame className="w-5 h-5 text-[#E5202F]" />
                      <h3 className="text-lg font-bold font-sans text-white">
                        {COPY.landing.whatsInside.cards[0]!.title}
                      </h3>
                    </div>
                    <span className="text-[10px] font-sans font-semibold uppercase tracking-[0.06em] text-[#8E8E9A] px-2 py-0.5 rounded bg-white/5">
                      {COPY.landing.whatsInside.cards[0]!.tag}
                    </span>
                  </div>
                  <p className="text-[#8E8E9A] text-xs sm:text-sm leading-relaxed">
                    {COPY.landing.whatsInside.cards[0]!.description}
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-black/40 border border-white/10 font-sans text-xs text-[#ECECF1] flex items-center justify-between gap-3">
                  <span className="truncate">&ldquo;{COPY.landing.whatsInside.cards[0]!.previewText}&rdquo;</span>
                  <span className="text-[11px] text-[#8E8E9A] shrink-0 font-mono" data-meta="true">
                    {COPY.landing.whatsInside.cards[0]!.previewAuthor}
                  </span>
                </div>
              </GlowCard>
            </div>

            <div className="lg:col-span-5 flex">
              <GlowCard intensity="low" className="p-6 text-left flex flex-col justify-between gap-6 w-full">
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <MessageSquare className="w-5 h-5 text-white" />
                      <h3 className="text-lg font-bold font-sans text-white">
                        {COPY.landing.whatsInside.cards[1]!.title}
                      </h3>
                    </div>
                    <span className="text-[10px] font-sans font-semibold uppercase tracking-[0.06em] text-[#8E8E9A] px-2 py-0.5 rounded bg-white/5">
                      {COPY.landing.whatsInside.cards[1]!.tag}
                    </span>
                  </div>
                  <p className="text-[#8E8E9A] text-xs sm:text-sm leading-relaxed">
                    {COPY.landing.whatsInside.cards[1]!.description}
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-black/40 border border-white/10 font-sans text-xs text-[#ECECF1] flex items-center justify-between gap-3">
                  <span className="truncate">&ldquo;{COPY.landing.whatsInside.cards[1]!.previewText}&rdquo;</span>
                  <span className="text-[11px] text-[#8E8E9A] shrink-0 font-mono" data-meta="true">
                    {COPY.landing.whatsInside.cards[1]!.previewAuthor}
                  </span>
                </div>
              </GlowCard>
            </div>

            {/* Row 2: 5 cols (Project Collab) / 7 cols (Direct Messages) */}
            <div className="lg:col-span-5 flex">
              <GlowCard intensity="low" className="p-6 text-left flex flex-col justify-between gap-6 w-full">
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Users className="w-5 h-5 text-white" />
                      <h3 className="text-lg font-bold font-sans text-white">
                        {COPY.landing.whatsInside.cards[2]!.title}
                      </h3>
                    </div>
                    <span className="text-[10px] font-sans font-semibold uppercase tracking-[0.06em] text-[#8E8E9A] px-2 py-0.5 rounded bg-white/5">
                      {COPY.landing.whatsInside.cards[2]!.tag}
                    </span>
                  </div>
                  <p className="text-[#8E8E9A] text-xs sm:text-sm leading-relaxed">
                    {COPY.landing.whatsInside.cards[2]!.description}
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-black/40 border border-white/10 font-sans text-xs text-[#ECECF1] flex items-center justify-between gap-3">
                  <span className="truncate">&ldquo;{COPY.landing.whatsInside.cards[2]!.previewText}&rdquo;</span>
                  <span className="text-[11px] text-[#8E8E9A] shrink-0 font-mono" data-meta="true">
                    {COPY.landing.whatsInside.cards[2]!.previewAuthor}
                  </span>
                </div>
              </GlowCard>
            </div>

            <div className="lg:col-span-7 flex">
              <GlowCard intensity="low" className="p-6 text-left flex flex-col justify-between gap-6 w-full">
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-5 h-5 text-[#FFD60A]" />
                      <h3 className="text-lg font-bold font-sans text-white">
                        {COPY.landing.whatsInside.cards[3]!.title}
                      </h3>
                    </div>
                    <span className="text-[10px] font-sans font-semibold uppercase tracking-[0.06em] text-[#8E8E9A] px-2 py-0.5 rounded bg-white/5">
                      {COPY.landing.whatsInside.cards[3]!.tag}
                    </span>
                  </div>
                  <p className="text-[#8E8E9A] text-xs sm:text-sm leading-relaxed">
                    {COPY.landing.whatsInside.cards[3]!.description}
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-black/40 border border-white/10 font-sans text-xs text-[#ECECF1] flex items-center justify-between gap-3">
                  <span className="truncate">&ldquo;{COPY.landing.whatsInside.cards[3]!.previewText}&rdquo;</span>
                  <span className="text-[11px] text-[#8E8E9A] shrink-0 font-mono" data-meta="true">
                    {COPY.landing.whatsInside.cards[3]!.previewAuthor}
                  </span>
                </div>
              </GlowCard>
            </div>
          </div>
        </div>
      </section>

      {/* 3. How it works */}
      <section id="how-it-works" className="py-16">
        <div className="max-w-[1120px] mx-auto px-4 md:px-6 lg:px-8">
          <div className="text-left max-w-2xl mb-12 flex flex-col gap-2">
            <Eyebrow>VERIFICATION</Eyebrow>
            <h2 className="text-2xl sm:text-3xl font-bold font-sans text-white">
              {COPY.landing.howItWorks.title}
            </h2>
            <p className="text-[#8E8E9A] text-sm sm:text-base">
              {COPY.landing.howItWorks.subtitle}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {COPY.landing.howItWorks.steps.map((step) => (
              <GlowCard key={step.number} intensity="low" className="p-6 text-left flex flex-col gap-3">
                <span className="text-2xl font-mono font-bold text-[#E5202F]" data-meta="true">
                  {step.number}
                </span>
                <h3 className="text-base font-bold font-sans text-white">
                  {step.title}
                </h3>
                <p className="text-xs sm:text-sm text-[#8E8E9A] leading-relaxed">
                  {step.description}
                </p>
              </GlowCard>
            ))}
          </div>
        </div>
      </section>

      {/* 4. What stays hidden, what doesn't */}
      <section className="py-16 bg-white/[0.01] border-y border-white/5">
        <div className="max-w-[1120px] mx-auto px-4 md:px-6 lg:px-8">
          <div className="text-left max-w-2xl mb-12 flex flex-col gap-2">
            <Eyebrow>HONEST PRIVACY</Eyebrow>
            <h2 className="text-2xl sm:text-3xl font-bold font-sans text-white">
              {COPY.landing.privacyMatrix.title}
            </h2>
            <p className="text-[#8E8E9A] text-sm sm:text-base">
              {COPY.landing.privacyMatrix.subtitle}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Stays Hidden */}
            <GlowCard intensity="low" className="p-6 text-left space-y-4">
              <div className="flex items-center gap-2 text-sm font-bold text-[#30D158] font-sans">
                <Shield className="w-4 h-4" />
                <span>WHAT STAYS HIDDEN</span>
              </div>
              <ul className="space-y-2.5 text-xs sm:text-sm text-[#8E8E9A]">
                {COPY.landing.privacyMatrix.staysHidden.map((item, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-[#30D158] shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </GlowCard>

            {/* What Shows */}
            <GlowCard intensity="low" className="p-6 text-left space-y-4">
              <div className="flex items-center gap-2 text-sm font-bold text-white font-sans">
                <Users className="w-4 h-4 text-[#E5202F]" />
                <span>WHAT SHOWS PUBLICLY</span>
              </div>
              <ul className="space-y-2.5 text-xs sm:text-sm text-[#8E8E9A]">
                {COPY.landing.privacyMatrix.whatShows.map((item, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#E5202F] shrink-0 mt-1.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </GlowCard>
          </div>
        </div>
      </section>

      {/* 5. House Rules */}
      <section className="py-16">
        <div className="max-w-[1120px] mx-auto px-4 md:px-6 lg:px-8">
          <div className="text-left max-w-2xl mb-12 flex flex-col gap-2">
            <Eyebrow>SAFETY</Eyebrow>
            <h2 className="text-2xl sm:text-3xl font-bold font-sans text-white">
              {COPY.landing.houseRules.title}
            </h2>
            <p className="text-[#8E8E9A] text-sm sm:text-base">
              {COPY.landing.houseRules.subtitle}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {COPY.landing.houseRules.rules.map((rule, i) => (
              <GlowCard key={i} intensity="low" className="p-6 text-left flex flex-col gap-3">
                <h3 className="text-base font-bold font-sans text-white">
                  {rule.title}
                </h3>
                <p className="text-xs sm:text-sm text-[#8E8E9A] leading-relaxed">
                  {rule.description}
                </p>
              </GlowCard>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Closing CTA Band */}
      <section className="py-16 bg-white/[0.02] border-t border-white/10">
        <div className="max-w-[1120px] mx-auto px-4 md:px-6 lg:px-8 text-center flex flex-col items-center gap-6">
          <h2 className="text-3xl sm:text-4xl font-bold font-sans text-white">
            {COPY.landing.closingCta.title}
          </h2>
          <p className="text-[#8E8E9A] text-sm sm:text-base max-w-xl">
            {COPY.landing.closingCta.description}
          </p>
          <Button
            variant="primary"
            size="lg"
            onClick={() => navigate(isAuthenticated ? '/home' : '/login')}
            className="shadow-[0_0_24px_rgba(229,32,47,0.4)] h-13 px-8"
          >
            {COPY.landing.closingCta.buttonText}
          </Button>
        </div>
      </section>
    </div>
  );
}
