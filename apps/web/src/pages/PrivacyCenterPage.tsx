import {
  CheckCircle2,
} from 'lucide-react';
import {
  GlowCard,
  Badge,
  PageTransition,
  Page,
  Section,
  Stack,
  PageHeader,
  Eyebrow,
} from '../components/ui';
import { useAuth } from '../lib/auth';
import {
  PRIVACY_FACTS,
  PRIVACY_LIMITS,
  WHO_CAN_SEE_WHAT,
} from '../content/privacy-facts';

export function PrivacyCenterPage() {
  const { user } = useAuth();

  return (
    <PageTransition>
      <Page maxWidth="960" className="relative z-10 text-left font-sans">
        <Stack gap={32}>
          <PageHeader
            eyebrow="TRANSPARENCY & CONTROLS"
            title="Privacy Center"
            description="Clear, honest, and verified documentation of what we hold, what stays hidden, and the limits of anonymity."
          />

          {/* 1. What We Hold About You (Real Data View) */}
          <Section>
            <Stack gap={12}>
              <Eyebrow>DATA TRANSPARENCY</Eyebrow>
              <h2 className="text-lg font-bold text-white font-sans">What we hold about your account</h2>

              <GlowCard intensity="low" className="p-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs font-sans">
                  <div className="p-3 rounded-xl bg-black/40 border border-white/5 space-y-1">
                    <span className="text-[#8E8E9A] block uppercase text-[10px]">Your College Email</span>
                    <span className="text-white font-semibold block">Stored only as a scrambled code made with a secret key</span>
                    <span className="text-[11px] text-[#30D158]">Plaintext email address is never stored</span>
                  </div>

                  <div className="p-3 rounded-xl bg-black/40 border border-white/5 space-y-1">
                    <span className="text-[#8E8E9A] block uppercase text-[10px]">USN Sequential Roll Digits</span>
                    <span className="text-white font-semibold block">Not stored</span>
                    <span className="text-[11px] text-[#8E8E9A]">Digits discarded in memory upon account creation</span>
                  </div>

                  <div className="p-3 rounded-xl bg-black/40 border border-white/5 space-y-1">
                    <span className="text-[#8E8E9A] block uppercase text-[10px]">Public Identity</span>
                    <span className="text-white font-semibold block">@{user?.handle || 'Unknown'}</span>
                    <span className="text-[11px] text-[#8E8E9A]">Pseudonym handle generated randomly</span>
                  </div>

                  <div className="p-3 rounded-xl bg-black/40 border border-white/5 space-y-1">
                    <span className="text-[#8E8E9A] block uppercase text-[10px]">Voice &amp; Audio Recordings</span>
                    <span className="text-white font-semibold block">Zero audio saved</span>
                    <span className="text-[11px] text-[#30D158]">Real-time WebRTC audio streams only</span>
                  </div>
                </div>
              </GlowCard>
            </Stack>
          </Section>

          {/* 2. Who Can See What Matrix */}
          <Section>
            <Stack gap={12}>
              <Eyebrow>VISIBILITY MATRIX</Eyebrow>
              <h2 className="text-lg font-bold text-white font-sans">Who can see what</h2>

              <div className="space-y-3">
                {WHO_CAN_SEE_WHAT.map((item) => (
                  <GlowCard key={item.entity} intensity="low" className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                    <div className="sm:w-1/4">
                      <span className="font-bold text-white block text-sm font-sans">{item.entity}</span>
                    </div>
                    <div className="sm:w-3/8 text-[#ECECF1] font-sans">
                      <span className="text-[10px] text-[#30D158] block uppercase font-semibold">Can See</span>
                      <span>{item.sees}</span>
                    </div>
                    <div className="sm:w-3/8 text-[#8E8E9A] font-sans">
                      <span className="text-[10px] text-[#FF5A66] block uppercase font-semibold">Never Sees</span>
                      <span>{item.neverSees}</span>
                    </div>
                  </GlowCard>
                ))}
              </div>
            </Stack>
          </Section>

          {/* 3. Verified Protections (Facts linked to tests) */}
          <Section>
            <Stack gap={12}>
              <Eyebrow>VERIFIED CONTROLS</Eyebrow>
              <h2 className="text-lg font-bold text-white font-sans">How we protect your anonymity</h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {PRIVACY_FACTS.map((fact) => (
                  <GlowCard key={fact.id} intensity="low" className="p-5 flex flex-col justify-between gap-3">
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-[#30D158]" />
                        <span className="text-xs font-bold text-white font-sans">{fact.statement}</span>
                      </div>
                      <p className="text-xs text-[#8E8E9A] leading-relaxed font-sans">{fact.explanation}</p>
                    </div>

                    <div className="pt-2 border-t border-white/5 flex items-center justify-between text-[10px] text-[#63636E] font-mono">
                      <span>Test ID: {fact.testId}</span>
                      <Badge variant="accent" size="sm">VERIFIED</Badge>
                    </div>
                  </GlowCard>
                ))}
              </div>
            </Stack>
          </Section>

          {/* 4. Honest Limits of Anonymity */}
          <Section>
            <Stack gap={12}>
              <Eyebrow>HONEST BOUNDARIES</Eyebrow>
              <h2 className="text-lg font-bold text-white font-sans">Limits of anonymity</h2>

              <GlowCard intensity="low" className="p-6 border-l-4 border-l-[#FFD60A]">
                <ul className="space-y-2.5 text-xs text-[#ECECF1] font-sans">
                  {PRIVACY_LIMITS.map((limit, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="text-[#FFD60A] font-bold">&bull;</span>
                      <span>{limit}</span>
                    </li>
                  ))}
                </ul>
              </GlowCard>
            </Stack>
          </Section>
        </Stack>
      </Page>
    </PageTransition>
  );
}
