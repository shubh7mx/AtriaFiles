import React, { useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import { Censored } from './Censored';
import { GlassNavbar } from './GlassNavbar';
import { SampleCardStack } from './SampleCardStack';
import { FeaturesFilesSection } from './FeaturesFilesSection';
import { HowItWorksSection } from './HowItWorksSection';
import { PrivacyMatrixSection } from './PrivacyMatrixSection';
import { HouseRulesSection } from './HouseRulesSection';
import { GlassFooter } from './GlassFooter';
import { type LaunchFeatureFlags } from '@atrifiles/shared';

export interface GlassLandingPageProps {
  flags?: Partial<LaunchFeatureFlags>;
}

export const GlassLandingPage: React.FC<GlassLandingPageProps> = ({ flags }) => {
  const [fxEnabled, setFxEnabled] = useState(() => {
    if (typeof window === 'undefined') return true;
    return localStorage.getItem('af_fx_enabled') !== 'false';
  });

  const [pointerOffset, setPointerOffset] = useState({ x: 0, y: 0 });
  const heroRef = useRef<HTMLDivElement>(null);

  const censorName = flags?.landing_censor_name ?? true;
  const signupsEnabled = flags?.signups_enabled ?? true;

  // Pointer movement subtle parallax (max 8px, fine pointer only)
  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!fxEnabled || !heroRef.current) return;
    const rect = heroRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width - 0.5) * 16;
    const y = ((e.clientY - rect.top) / rect.height - 0.5) * 16;
    setPointerOffset({
      x: Math.max(-8, Math.min(8, x)),
      y: Math.max(-8, Math.min(8, y)),
    });
  };

  const handleMouseLeave = () => {
    setPointerOffset({ x: 0, y: 0 });
  };

  return (
    <div
      id="main-content"
      data-meta="landing"
      className="relative min-h-screen bg-[#07070A] text-[#ECECF1] font-sans selection:bg-[#E5202F]/30 selection:text-white overflow-x-hidden"
    >
      {/* 1. Floating Rounded Glass Navbar */}
      <GlassNavbar />

      {/* Living Ambient Glows (Slow Breathing) */}
      {fxEnabled && (
        <div className="pointer-events-none fixed inset-0 overflow-hidden z-0 select-none" aria-hidden="true">
          <div
            className="absolute -top-[10%] left-1/2 -translate-x-1/2 w-[100vw] max-w-[1200px] h-[600px] opacity-90 animate-[heroHaloBreathe_8s_ease-in-out_infinite_alternate]"
            style={{
              background:
                'radial-gradient(circle at 50% 15%, rgba(229, 32, 47, 0.16) 0%, rgba(163, 0, 26, 0.05) 50%, transparent 80%)',
            }}
          />
          <div
            className="absolute top-[40%] right-[-10%] w-[500px] h-[500px] rounded-full opacity-40 blur-3xl pointer-events-none"
            style={{
              background: 'radial-gradient(circle, rgba(229, 32, 47, 0.12) 0%, transparent 70%)',
            }}
          />
        </div>
      )}

      {/* 2. Hero Section */}
      <section
        ref={heroRef}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        className="pt-28 pb-16 md:pt-36 md:pb-24 relative z-10"
      >
        <div className="max-w-[1120px] mx-auto px-4 md:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">
            {/* Left Column: Headlines & Action CTAs */}
            <div className="lg:col-span-7 flex flex-col gap-6 text-left">
              {/* Mono Eyebrow */}
              <div className="inline-flex items-center gap-2">
                <span className="text-xs font-mono text-[#9A9AA8]">
                  <span className="text-[#E5202F] font-bold mr-1.5">//</span>
                  students only
                </span>
              </div>

              {/* Main Headline with Censored component */}
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-white font-sans tracking-tight leading-[1.08] text-balance">
                A private network for <Censored censor={censorName} /> students.
              </h1>

              {/* Subtitles */}
              <div className="space-y-1.5 max-w-xl">
                <p className="text-base sm:text-lg text-[#ECECF1] font-sans font-medium">
                  Anonymous. Moderated. Made by students.
                </p>
                <p className="text-xs sm:text-sm text-[#9A9AA8] font-sans">
                  Independent student project, not affiliated with any institution.
                </p>
              </div>

              {/* Action Buttons Row */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-4 pt-2">
                <Link
                  to="/login"
                  className="inline-flex items-center justify-center gap-2 h-12 px-6 rounded-xl bg-[#E5202F] hover:bg-[#FF3B47] text-white font-bold font-sans text-sm tracking-wide shadow-[0_0_20px_rgba(229,32,47,0.4)] hover:shadow-[0_0_28px_rgba(255,59,71,0.6)] transition-all cursor-pointer whitespace-nowrap active:scale-98"
                >
                  <span className="hidden sm:inline">Sign in with college email</span>
                  <span className="sm:hidden">Sign in with email</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </Link>

                <Link
                  to="/rules"
                  className="text-xs sm:text-sm font-mono text-[#9A9AA8] hover:text-white transition-colors text-left sm:text-center px-1 py-2"
                >
                  [ Read the rules ]
                </Link>
              </div>

              {/* Verified Privacy Micro-copy */}
              <div className="flex items-center gap-2 text-xs font-mono text-[#9A9AA8] pt-1">
                <ShieldCheck className="w-4 h-4 text-[#30D158] shrink-0" />
                <span>We only store a scrambled hash of your college email.</span>
              </div>
            </div>

            {/* Right Column: Hero Sample Stack with Pointer Parallax */}
            <div
              className="lg:col-span-5 flex justify-center lg:justify-end transition-transform duration-100 ease-out"
              style={{
                transform: fxEnabled
                  ? `translate3d(${pointerOffset.x}px, ${pointerOffset.y}px, 0)`
                  : 'none',
              }}
            >
              <SampleCardStack signupsEnabled={signupsEnabled} />
            </div>
          </div>
        </div>
      </section>

      {/* 3. Section: What's Inside / THE FILES */}
      <FeaturesFilesSection flags={flags} />

      {/* 4. Section: How It Works */}
      <HowItWorksSection />

      {/* 5. Section: Privacy Matrix */}
      <PrivacyMatrixSection />

      {/* 6. Section: House Rules */}
      <HouseRulesSection />

      {/* 7. Closing Call To Action Glass Band */}
      <section className="py-20 relative z-10">
        <div className="max-w-[1120px] mx-auto px-4 md:px-6 lg:px-8">
          <div className="rounded-3xl p-8 sm:p-12 bg-gradient-to-b from-[#1A1A24]/90 to-[#0E0E14]/95 border border-[#FF3B47]/30 shadow-[0_0_50px_rgba(229,32,47,0.25)] backdrop-blur-2xl text-center space-y-6 relative overflow-hidden">
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-3/4 h-24 bg-[#E5202F]/15 blur-3xl pointer-events-none" />

            <div className="space-y-2 max-w-xl mx-auto">
              <span className="text-xs font-mono text-[#FF4455] font-bold uppercase tracking-widest">
                // ENTER THE FILES
              </span>
              <h2 className="text-3xl sm:text-4xl font-extrabold text-white font-sans tracking-tight">
                Join your campus network.
              </h2>
              <p className="text-xs sm:text-sm text-[#9A9AA8] font-sans">
                Verify with your college email to receive your random handle and participate in discussions.
              </p>
            </div>

            <div className="pt-2 flex justify-center">
              <Link
                to="/login"
                className="inline-flex items-center gap-2 h-12 px-8 rounded-xl bg-[#E5202F] hover:bg-[#FF3B47] text-white font-bold font-sans text-sm tracking-wide shadow-[0_0_24px_rgba(229,32,47,0.5)] transition-all cursor-pointer active:scale-95"
              >
                <span>Sign in with college email</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 8. Glass Footer */}
      <GlassFooter onToggleFx={setFxEnabled} fxEnabled={fxEnabled} />
    </div>
  );
};
