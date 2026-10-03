import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  MessageSquare,
  Flame,
  Users,
  ArrowRight,
} from 'lucide-react';
import {
  Button,
  Badge,
  Icon,
  Disclaimer,
  AmbientBackground,
  GlowCard,
  Eyebrow,
} from '../components/ui';
import { useAuth } from '../lib/auth';
import '../landing-styles.css';

export function LandingPage() {
  const navigate = useNavigate();
  const { isAuthenticated, user } = useAuth();

  const [showStickyBottomBar, setShowStickyBottomBar] = useState(false);

  const heroBtnRef = useRef<HTMLDivElement>(null);
  const bentoRef = useRef<HTMLDivElement>(null);

  // If already authenticated and rules accepted, automatically bypass landing page and route to /home
  useEffect(() => {
    if (isAuthenticated && user?.rulesAccepted) {
      navigate('/home', { replace: true });
    }
  }, [isAuthenticated, user, navigate]);

  useEffect(() => {
    const handleScroll = () => {
      if (heroBtnRef.current) {
        const rect = heroBtnRef.current.getBoundingClientRect();
        setShowStickyBottomBar(rect.bottom < 0);
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <div className="relative min-h-screen text-[#ECECF1] font-sans selection:bg-[#E5202F]/30 selection:text-white">
      {/* 1. Ambient Red Atmosphere (High Intensity on Landing) */}
      <AmbientBackground intensity="high" />

      {/* 2. Hero Section */}
      <section className="pt-12 pb-16 md:pt-20 md:pb-24">
        <div className="landing-container">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">
            {/* Left Column: Claims & Entry Callout */}
            <div className="lg:col-span-7 flex flex-col gap-6 text-left">
              {/* Eyebrow */}
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.03] border border-white/10 w-fit">
                <span className="w-1.5 h-1.5 rounded-full bg-[#E5202F]" />
                <Eyebrow>100% UNTRACKED STUDENT NETWORK</Eyebrow>
              </div>

              {/* Display Headline */}
              <h1 className="text-4xl sm:text-5xl md:text-6xl font-bold font-sans tracking-tight text-white leading-[1.08]">
                Where Atria Speaks{' '}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#FF5A66] via-[#E5202F] to-[#FF3B47]">
                  Freely &amp; Safely
                </span>
              </h1>

              {/* Sub-headline */}
              <p className="type-body text-[#8E8E9A] max-w-xl text-base sm:text-lg leading-relaxed">
                Anonymous student discourse, unhinged confessions, and authentic project collaboration. Authenticate securely with your college email. Real names and sequential roll numbers are permanently scrubbed in memory.
              </p>

              {/* CTA Row */}
              <div ref={heroBtnRef} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 pt-2">
                <Button
                  variant="primary"
                  size="lg"
                  onClick={() => navigate(isAuthenticated ? '/home' : '/login')}
                  className="shadow-[0_0_24px_rgba(229,32,47,0.4)] hover:shadow-[0_0_32px_rgba(229,32,47,0.6)] h-13 flex items-center justify-center gap-2"
                >
                  <span>{isAuthenticated ? 'Enter Campus Enclave' : 'Enter Campus Vault'}</span>
                  <Icon icon={ArrowRight} size={18} />
                </Button>

                <div className="flex items-center gap-2 text-xs font-mono text-[#8E8E9A] px-2 py-1 justify-center sm:justify-start">
                  <span className="w-2 h-2 rounded-full bg-[#30D158] animate-pulse" />
                  <span>College Domain Only</span>
                </div>
              </div>
            </div>

            {/* Right Column: Live Mock Terminal Preview */}
            <div className="lg:col-span-5">
              <GlowCard intensity="high" className="p-5 overflow-hidden">
                <div className="flex items-center justify-between pb-3 mb-3 border-b border-white/10">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#E5202F]/60" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#FFD60A]/60" />
                    <span className="w-2.5 h-2.5 rounded-full bg-[#30D158]/60" />
                    <span className="text-xs font-mono text-[#8E8E9A] ml-2">#general-lounge</span>
                  </div>
                  <Badge variant="accent" size="sm">
                    LIVE FEED
                  </Badge>
                </div>

                <div className="space-y-3 font-mono text-xs">
                  <div className="p-3 rounded-lg bg-black/40 border border-white/5 flex flex-col gap-1 text-left">
                    <div className="flex items-center justify-between text-[#8E8E9A]">
                      <span className="text-white font-semibold">@CrimsonFox</span>
                      <span>2m ago</span>
                    </div>
                    <p className="text-[#ECECF1] font-sans text-xs">
                      Internal marks are finally out on the portal. Curve looks pretty generous this time.
                    </p>
                  </div>

                  <div className="p-3 rounded-lg bg-black/40 border border-white/5 flex flex-col gap-1 text-left">
                    <div className="flex items-center justify-between text-[#8E8E9A]">
                      <span className="text-[#FF5A66] font-semibold">@NeonFalcon</span>
                      <span>just now</span>
                    </div>
                    <p className="text-[#ECECF1] font-sans text-xs">
                      Anyone building for the upcoming hackathon? Looking for 1 backend dev.
                    </p>
                  </div>
                </div>
              </GlowCard>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Core Principles / Feature Grid */}
      <section className="py-16 bg-white/[0.01] border-y border-white/5">
        <div className="landing-container">
          <div className="text-center max-w-2xl mx-auto mb-12 flex flex-col gap-3">
            <Eyebrow>ZERO DATA LEAKAGE</Eyebrow>
            <h2 className="text-2xl sm:text-3xl font-bold font-sans text-white">
              Built for Complete Student Anonymity
            </h2>
            <p className="type-body text-[#8E8E9A] text-sm sm:text-base">
              Everything in AtriaFiles is architected with strict cryptographic separation between your identity and your campus activity.
            </p>
          </div>

          <div ref={bentoRef} className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Card 1: Confessions */}
            <GlowCard intensity="low" className="p-6 text-left flex flex-col gap-4">
              <div className="w-10 h-10 rounded-xl bg-[#E5202F]/10 border border-[#E5202F]/30 flex items-center justify-center text-[#E5202F]">
                <Flame className="w-5 h-5" />
              </div>
              <h3 className="type-title font-sans font-bold text-white">
                100% Anonymous Confessions
              </h3>
              <p className="type-caption text-[#8E8E9A]">
                Share unfiltered campus moments, crush callouts, and raw thoughts. Strict zero-tracking policy with zero handles attached.
              </p>
            </GlowCard>

            {/* Card 2: Channels & Discussions */}
            <GlowCard intensity="low" className="p-6 text-left flex flex-col gap-4">
              <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-white">
                <MessageSquare className="w-5 h-5" />
              </div>
              <h3 className="type-title font-sans font-bold text-white">
                Real-Time Campus Enclaves
              </h3>
              <p className="type-caption text-[#8E8E9A]">
                Topic-based channels for academics, placements, memes, and branch banter. Pseudonymous handles change per user preference.
              </p>
            </GlowCard>

            {/* Card 3: Hackathon & Project Collab */}
            <GlowCard intensity="low" className="p-6 text-left flex flex-col gap-4">
              <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-white">
                <Users className="w-5 h-5" />
              </div>
              <h3 className="type-title font-sans font-bold text-white">
                Project &amp; Team Matching
              </h3>
              <p className="type-caption text-[#8E8E9A]">
                Post ideas and form squads without awkward networking. Connect directly based on skills and shared ambitions.
              </p>
            </GlowCard>
          </div>
        </div>
      </section>

      {/* 4. Sticky Mobile / Scroll CTA Bar */}
      {showStickyBottomBar && (
        <div className="fixed bottom-0 left-0 right-0 z-40 bg-[#07070A]/90 backdrop-blur-md border-t border-white/10 p-3 sm:p-4 animate-in slide-in-from-bottom duration-200">
          <div className="landing-container flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#30D158]" />
              <span className="text-xs font-mono text-[#ECECF1] hidden sm:inline">
                Atria College Anonymous Network
              </span>
            </div>
            <Button
              variant="primary"
              size="sm"
              onClick={() => navigate(isAuthenticated ? '/home' : '/login')}
              className="shadow-[0_0_16px_rgba(229,32,47,0.4)] flex items-center gap-1.5"
            >
              <span>{isAuthenticated ? 'Enter Enclave' : 'Enter Vault'}</span>
              <Icon icon={ArrowRight} size={14} />
            </Button>
          </div>
        </div>
      )}

      {/* 5. Institutional Disclaimer */}
      <footer className="py-8 border-t border-white/5">
        <div className="landing-container">
          <Disclaimer variant="short" />
        </div>
      </footer>
    </div>
  );
}
