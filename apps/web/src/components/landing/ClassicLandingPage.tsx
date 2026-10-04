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
} from '../ui';
import { useAuth } from '../../lib/auth';
import { COPY } from '../../content/copy';
import '../../landing-styles.css';

export function ClassicLandingPage() {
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
              <div className="inline-flex">
                <Eyebrow>{COPY.brand.badge}</Eyebrow>
              </div>

              <h1 className="type-hero text-white tracking-tight text-balance">
                The private campus network for Atria students.
              </h1>

              <div className="flex flex-col gap-2 max-w-xl">
                <p className="type-body text-[#ECECF1] font-medium leading-relaxed">
                  Join real-time chat rooms, post anonymous confessions, share honest feedback, and collaborate on projects with verified classmates.
                </p>
                <p className="type-caption text-[#8E8E9A]">
                  Independent student-run platform. Not officially affiliated with Atria Institute of Technology.
                </p>
              </div>

              {/* CTAs */}
              <div className="flex flex-wrap items-center gap-4 pt-2">
                <Button
                  variant="primary"
                  size="lg"
                  rightIcon={<ArrowRight className="w-4 h-4" />}
                  onClick={() => navigate(isAuthenticated ? '/home' : '/login')}
                  className="shadow-[0_0_24px_rgba(229,32,47,0.4)]"
                >
                  {isAuthenticated ? 'Open Enclave' : 'Sign in with college email'}
                </Button>

                <Button
                  variant="ghost"
                  size="lg"
                  onClick={() => navigate('/rules')}
                >
                  Read House Rules
                </Button>
              </div>

              {/* Verified Badge */}
              <div className="flex items-center gap-2 pt-2 text-[#8E8E9A] type-caption">
                <Shield className="w-4 h-4 text-[#30D158]" />
                <span>Verified with your @atria.edu email. Raw email is never stored.</span>
              </div>
            </div>

            {/* Right Column (5 cols): Interactive 3D Card Preview */}
            <div
              ref={cardContainerRef}
              onMouseMove={handleMouseMove}
              onMouseLeave={handleMouseLeave}
              className="lg:col-span-5 flex justify-center lg:justify-end"
            >
              <div
                className="w-full max-w-sm rounded-[24px] p-6 bg-[#121218]/90 border border-white/10 shadow-[0_24px_48px_rgba(0,0,0,0.8)] backdrop-blur-2xl transition-transform duration-100 ease-out select-none text-left"
                style={{
                  transform: `perspective(1000px) rotateX(${rotate.x}deg) rotateY(${rotate.y}deg)`,
                }}
              >
                {/* Card Top Pill */}
                <div className="flex items-center justify-between pb-4 border-b border-white/10 mb-5">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#30D158] animate-pulse" />
                    <span className="type-caption font-mono text-[#8E8E9A]">ATRIA STUDENT PASS</span>
                  </div>
                  <span className="type-caption font-mono text-[#E5202F] font-bold">ACTIVE</span>
                </div>

                {/* Avatar and Pseudonym */}
                <div className="flex items-center gap-4 mb-6">
                  <Avatar name="RedFox42" size="lg" />
                  <div>
                    <div className="type-title text-white font-bold">@RedFox42</div>
                    <div className="type-caption text-[#8E8E9A]">CSE · 3rd Year</div>
                  </div>
                </div>

                {/* Micro Feed Preview */}
                <div className="space-y-3">
                  <div className="p-3 rounded-xl bg-white/[0.03] border border-white/5 space-y-1">
                    <div className="flex items-center justify-between type-caption text-[#8E8E9A]">
                      <span className="text-[#E5202F] font-bold">#1042 · Confession</span>
                      <span>12m ago</span>
                    </div>
                    <p className="type-caption text-[#ECECF1]">
                      &ldquo;Whoever left the DSA notes in Room 302, you saved my semester.&rdquo;
                    </p>
                  </div>

                  <div className="p-3 rounded-xl bg-white/[0.03] border border-white/5 space-y-1">
                    <div className="flex items-center justify-between type-caption text-[#8E8E9A]">
                      <span className="text-[#30D158] font-bold">General Lounge</span>
                      <span>2m ago</span>
                    </div>
                    <p className="type-caption text-[#ECECF1]">
                      &ldquo;Is the library open late tonight for exam prep?&rdquo;
                    </p>
                  </div>
                </div>

                {/* Live Campus Indicator */}
                <div className="mt-6 pt-4 border-t border-white/10 flex items-center justify-between type-caption text-[#8E8E9A]">
                  <div className="flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#E5202F]" />
                    <span>Real-time SFU Voice</span>
                  </div>
                  <span className="font-mono text-[#30D158]">Online</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Feature Grid: Four Core Pillars */}
      <section className="py-16 md:py-24 border-t border-white/5">
        <div className="max-w-[1120px] mx-auto px-4 md:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-16 space-y-3">
            <h2 className="type-h2 text-white">
              Built specifically for campus life.
            </h2>
            <p className="type-body text-[#8E8E9A]">
              An exclusive digital common room where students communicate freely without corporate surveillance.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Card 1: Chat Rooms */}
            <GlowCard className="p-6 md:p-8 space-y-4 text-left">
              <div className="w-12 h-12 rounded-2xl bg-[#E5202F]/10 border border-[#E5202F]/30 flex items-center justify-center text-[#E5202F]">
                <MessageSquare className="w-6 h-6" />
              </div>
              <h3 className="type-title text-white">Campus Chat Rooms</h3>
              <p className="type-body text-[#8E8E9A]">
                Join public channels like General Lounge, Placements, and Freshers Hub with persistent real-time messaging and rich reactions.
              </p>
            </GlowCard>

            {/* Card 2: Confessions */}
            <GlowCard className="p-6 md:p-8 space-y-4 text-left">
              <div className="w-12 h-12 rounded-2xl bg-[#E5202F]/10 border border-[#E5202F]/30 flex items-center justify-center text-[#E5202F]">
                <Flame className="w-6 h-6" />
              </div>
              <h3 className="type-title text-white">Anonymous Confessions</h3>
              <p className="type-body text-[#8E8E9A]">
                Share honest thoughts, crushes, and apologies. All submissions are queued for moderation to prevent abuse and toxicity.
              </p>
            </GlowCard>

            {/* Card 3: Project Collab */}
            <GlowCard className="p-6 md:p-8 space-y-4 text-left">
              <div className="w-12 h-12 rounded-2xl bg-[#E5202F]/10 border border-[#E5202F]/30 flex items-center justify-center text-[#E5202F]">
                <Users className="w-6 h-6" />
              </div>
              <h3 className="type-title text-white">Project & Hackathon Collab</h3>
              <p className="type-body text-[#8E8E9A]">
                Find teammates for hackathons, study squads, and side projects with filtered skill tags and request workflows.
              </p>
            </GlowCard>

            {/* Card 4: Brutal Feedback */}
            <GlowCard className="p-6 md:p-8 space-y-4 text-left">
              <div className="w-12 h-12 rounded-2xl bg-[#E5202F]/10 border border-[#E5202F]/30 flex items-center justify-center text-[#E5202F]">
                <Shield className="w-6 h-6" />
              </div>
              <h3 className="type-title text-white">Brutal Campus Feedback</h3>
              <p className="type-body text-[#8E8E9A]">
                Upvote and discuss campus issues, facility improvements, and academic experiences without fear of retaliation.
              </p>
            </GlowCard>
          </div>
        </div>
      </section>

      {/* 3. How It Works: 3 Step Protocol */}
      <section className="py-16 md:py-24 border-t border-white/5 bg-[#121218]/30">
        <div className="max-w-[1120px] mx-auto px-4 md:px-6 lg:px-8 text-left">
          <div className="max-w-xl mb-16 space-y-3">
            <h2 className="type-h2 text-white">How verification works.</h2>
            <p className="type-body text-[#8E8E9A]">
              We prove you are an active student without permanently storing your identity.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="space-y-3">
              <div className="font-mono text-xl font-bold text-[#E5202F]">01</div>
              <h3 className="type-title text-white">Enter College Email</h3>
              <p className="type-body text-[#8E8E9A]">
                We send a 6-digit one-time code to your official @atria.edu inbox.
              </p>
            </div>

            <div className="space-y-3">
              <div className="font-mono text-xl font-bold text-[#E5202F]">02</div>
              <h3 className="type-title text-white">Keyed Hashing</h3>
              <p className="type-body text-[#8E8E9A]">
                Your email is converted into a irreversible hash. The raw address is deleted from memory.
              </p>
            </div>

            <div className="space-y-3">
              <div className="font-mono text-xl font-bold text-[#E5202F]">03</div>
              <h3 className="type-title text-white">Pseudonym Assigned</h3>
              <p className="type-body text-[#8E8E9A]">
                You receive a randomized handle and avatar to participate safely in campus discussions.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Privacy Matrix: What's Hidden vs Visible */}
      <section className="py-16 md:py-24 border-t border-white/5">
        <div className="max-w-[1120px] mx-auto px-4 md:px-6 lg:px-8 text-left">
          <div className="text-center max-w-2xl mx-auto mb-16 space-y-3">
            <h2 className="type-h2 text-white">Transparent privacy boundaries.</h2>
            <p className="type-body text-[#8E8E9A]">
              We clearly separate what stays confidential from what is visible to classmates.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* Stays Hidden */}
            <div className="p-6 md:p-8 rounded-3xl bg-[#121218]/60 border border-white/10 space-y-6">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-[#30D158]/10 text-[#30D158] flex items-center justify-center font-bold">
                  ✓
                </div>
                <h3 className="type-title text-white">What Stays Hidden</h3>
              </div>

              <ul className="space-y-4 type-body text-[#ECECF1]">
                <li className="flex items-start gap-3">
                  <Check className="w-5 h-5 text-[#30D158] shrink-0 mt-0.5" />
                  <span>Your raw email address (converted to an irreversible secret-key hash)</span>
                </li>
                <li className="flex items-start gap-3">
                  <Check className="w-5 h-5 text-[#30D158] shrink-0 mt-0.5" />
                  <span>Your university roll number and USN digits</span>
                </li>
                <li className="flex items-start gap-3">
                  <Check className="w-5 h-5 text-[#30D158] shrink-0 mt-0.5" />
                  <span>Confession author records and session tokens</span>
                </li>
                <li className="flex items-start gap-3">
                  <Check className="w-5 h-5 text-[#30D158] shrink-0 mt-0.5" />
                  <span>Voice streams (real-time WebRTC, never recorded)</span>
                </li>
              </ul>
            </div>

            {/* What's Visible */}
            <div className="p-6 md:p-8 rounded-3xl bg-[#121218]/60 border border-white/10 space-y-6">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-white/10 text-white flex items-center justify-center font-bold">
                  •
                </div>
                <h3 className="type-title text-white">What is Visible</h3>
              </div>

              <ul className="space-y-4 type-body text-[#ECECF1]">
                <li className="flex items-start gap-3">
                  <span className="w-1.5 h-1.5 rounded-full bg-white shrink-0 mt-2.5" />
                  <span>Your random pseudonym handle (e.g. @RedFox42)</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="w-1.5 h-1.5 rounded-full bg-white shrink-0 mt-2.5" />
                  <span>Your generative terminal avatar</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="w-1.5 h-1.5 rounded-full bg-white shrink-0 mt-2.5" />
                  <span>Public messages sent to campus chat rooms</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="w-1.5 h-1.5 rounded-full bg-white shrink-0 mt-2.5" />
                  <span>Approved anonymous confessions on the public feed</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Closing CTA */}
      <section className="py-20 border-t border-white/5">
        <div className="max-w-[800px] mx-auto px-4 text-center space-y-6">
          <h2 className="type-h2 text-white">Ready to join your campus?</h2>
          <p className="type-body text-[#8E8E9A] max-w-lg mx-auto">
            Sign in with your official @atria.edu email to receive your pseudonym handle and start chatting.
          </p>
          <div>
            <Button
              variant="primary"
              size="lg"
              rightIcon={<ArrowRight className="w-4 h-4" />}
              onClick={() => navigate('/login')}
              className="shadow-[0_0_24px_rgba(229,32,47,0.4)]"
            >
              Sign in with college email
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
