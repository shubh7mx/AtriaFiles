import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Flame,
  MessageSquare,
  Users,
  Shield,
  Check,
} from 'lucide-react';
import {
  Button,
  AmbientBackground,
  GlowCard,
  Eyebrow,
} from '../components/ui';
import { useAuth } from '../lib/auth';
import { COPY } from '../content/copy';
import '../landing-styles.css';

export function LandingPage() {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();

  return (
    <div className="relative min-h-screen text-[#ECECF1] font-sans selection:bg-[#E5202F]/30 selection:text-white pb-16">
      {/* Ambient Red Atmosphere */}
      <AmbientBackground intensity="high" />

      {/* 1. Hero Section */}
      <section className="pt-12 pb-16 md:pt-20 md:pb-24">
        <div className="max-w-[1120px] mx-auto px-4 md:px-6 lg:px-8">
          <div className="max-w-3xl flex flex-col gap-6 text-left">
            {/* Eyebrow */}
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.04] border border-white/10 w-fit">
              <span className="w-1.5 h-1.5 rounded-full bg-[#E5202F]" />
              <Eyebrow>{COPY.landing.eyebrow}</Eyebrow>
            </div>

            {/* Headline */}
            <h1 className="text-4xl sm:text-5xl md:text-6xl font-bold font-sans tracking-tight text-white leading-[1.08]">
              {COPY.brand.name}
              <span className="text-[#E5202F]">{COPY.brand.suffix}</span>{' '}
              <span className="text-[#ECECF1]">
                {COPY.landing.headline}
              </span>
            </h1>

            {/* Subheadline */}
            <p className="text-[#8E8E9A] text-base sm:text-lg leading-relaxed max-w-2xl font-sans">
              {COPY.landing.subheadline}
            </p>

            {/* CTA Row */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 pt-4">
              <Button
                variant="primary"
                size="lg"
                onClick={() => navigate(isAuthenticated ? '/home' : '/login')}
                className="shadow-[0_0_24px_rgba(229,32,47,0.4)] h-13 flex items-center justify-center gap-2"
              >
                <span>{COPY.landing.primaryCta}</span>
                <ArrowRight className="w-4 h-4" />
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
        </div>
      </section>

      {/* 2. Bento: What's inside */}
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

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {COPY.landing.whatsInside.cards.map((card) => (
              <GlowCard key={card.id} intensity="low" className="p-6 text-left flex flex-col justify-between gap-6">
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-bold font-sans text-white">
                      {card.title}
                    </h3>
                    <span className="text-xs font-mono text-[#8E8E9A] px-2 py-0.5 rounded bg-white/5">
                      {card.previewAuthor}
                    </span>
                  </div>
                  <p className="text-[#8E8E9A] text-xs sm:text-sm leading-relaxed">
                    {card.description}
                  </p>
                </div>

                {/* Redacted Preview Snippet */}
                <div className="p-3.5 rounded-xl bg-black/40 border border-white/10 font-mono text-xs text-[#ECECF1] flex items-center justify-between gap-3">
                  <span className="truncate">{card.previewRedacted}</span>
                  <span className="text-[10px] text-[#30D158] font-bold shrink-0">ACTIVE</span>
                </div>
              </GlowCard>
            ))}
          </div>
        </div>
      </section>

      {/* 3. How it works */}
      <section className="py-16">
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
                <span className="text-2xl font-mono font-bold text-[#E5202F]">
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
              <div className="flex items-center gap-2 text-sm font-bold text-[#30D158] font-mono">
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
              <div className="flex items-center gap-2 text-sm font-bold text-white font-mono">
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
