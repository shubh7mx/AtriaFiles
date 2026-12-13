import { useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  ArrowLeft,
  ShieldCheck,
  EyeOff,
  Lock,
  FileText,
  AlertTriangle,
  Fingerprint,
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
  const navigate = useNavigate();
  const { user } = useAuth();

  return (
    <PageTransition>
      <Page
        maxWidth="960"
        className="relative z-10 text-left font-sans py-10 w-full max-w-[1120px] px-4 md:px-6 lg:px-8"
      >
        <Stack gap={32}>
          {/* Back button and page header */}
          <div className="flex flex-col gap-4">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-white/[0.04] border border-white/10 hover:border-white/20 text-xs font-mono text-[#8E8E9A] hover:text-white transition-all cursor-pointer w-fit"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>BACK</span>
            </button>

            <PageHeader
              eyebrow="TRANSPARENCY & ENCLAVE ARCHITECTURE"
              title="Privacy & Data Minimization"
              description="Clear, honest documentation of what we hold, what stays hidden, and the boundaries of platform anonymity."
            />
          </div>

          {/* 1. Account Identity & Data Storage Summary */}
          <Section>
            <Stack gap={16}>
              <div className="flex items-center justify-between">
                <Eyebrow>DATA TRANSPARENCY</Eyebrow>
                <div className="flex items-center gap-1.5 text-xs text-[#30D158] font-mono">
                  <ShieldCheck className="w-4 h-4" />
                  <span>DATA MINIMIZATION</span>
                </div>
              </div>
              <h2 className="text-lg font-bold text-white font-sans">What we hold about your account</h2>

              <GlowCard intensity="low" className="p-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs font-sans">
                  <div className="p-4 rounded-xl bg-black/40 border border-white/5 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[#8E8E9A] block uppercase text-[10px] font-mono">Your College Email</span>
                      <Lock className="w-3.5 h-3.5 text-[#30D158]" />
                    </div>
                    <span className="text-white font-semibold block">Stored only as a scrambled HMAC hash</span>
                    <span className="text-[11px] text-[#30D158] block">Plaintext email is NEVER stored in database records</span>
                  </div>

                  <div className="p-4 rounded-xl bg-black/40 border border-white/5 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[#8E8E9A] block uppercase text-[10px] font-mono">Your Public Pseudonym</span>
                      <Fingerprint className="w-3.5 h-3.5 text-[#E5202F]" />
                    </div>
                    <span className="text-white font-mono font-bold block text-sm">@{user?.handle || 'Anon'}</span>
                    <span className="text-[11px] text-[#8E8E9A] block">Changeable once every 7 days in Settings</span>
                  </div>

                  <div className="p-4 rounded-xl bg-black/40 border border-white/5 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[#8E8E9A] block uppercase text-[10px] font-mono">Confessions Authorship</span>
                      <EyeOff className="w-3.5 h-3.5 text-[#30D158]" />
                    </div>
                    <span className="text-white font-semibold block">Fully separated from your public profile</span>
                    <span className="text-[11px] text-[#30D158] block">Public queries can NEVER connect author to handle</span>
                  </div>

                  <div className="p-4 rounded-xl bg-black/40 border border-white/5 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[#8E8E9A] block uppercase text-[10px] font-mono">Private 1-on-1 Messages</span>
                      <FileText className="w-3.5 h-3.5 text-[#FFD60A]" />
                    </div>
                    <span className="text-white font-semibold block">Accessible ONLY between paired mutuals</span>
                    <span className="text-[11px] text-[#8E8E9A] block">Deleted anytime on mutual unpair</span>
                  </div>
                </div>
              </GlowCard>
            </Stack>
          </Section>

          {/* 2. Who Can See What Matrix */}
          <Section>
            <Stack gap={16}>
              <Eyebrow>ACCESS CONTROL MATRIX</Eyebrow>
              <h2 className="text-lg font-bold text-white font-sans">Who can see what</h2>

              <div className="overflow-x-auto rounded-2xl border border-white/10 bg-black/60 shadow-2xl">
                <table className="w-full text-xs text-left font-sans">
                  <thead className="bg-white/[0.04] text-[#8E8E9A] uppercase font-mono border-b border-white/10 text-[11px]">
                    <tr>
                      <th className="p-4">Party / Observer</th>
                      <th className="p-4">Information They Can See</th>
                      <th className="p-4">Information They Can NEVER Access</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5 text-[#ECECF1]">
                    {WHO_CAN_SEE_WHAT.map((row, idx) => (
                      <tr key={idx} className="hover:bg-white/[0.02] transition-colors">
                        <td className="p-4 font-semibold text-white">{row.entity}</td>
                        <td className="p-4 text-[#8E8E9A] leading-relaxed">{row.sees}</td>
                        <td className="p-4 text-[#30D158] leading-relaxed">{row.neverSees}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Stack>
          </Section>

          {/* 3. Verified Architectural Invariants */}
          <Section>
            <Stack gap={16}>
              <Eyebrow>SECURITY GUARANTEES</Eyebrow>
              <h2 className="text-lg font-bold text-white font-sans">Core privacy invariants</h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {PRIVACY_FACTS.map((fact) => (
                  <GlowCard key={fact.id} intensity="low" className="p-5 flex flex-col justify-between gap-3">
                    <div className="space-y-2">
                      <div className="flex items-start gap-2.5">
                        <CheckCircle2 className="w-4 h-4 text-[#30D158] shrink-0 mt-0.5" />
                        <span className="text-xs font-bold text-white font-sans">{fact.statement}</span>
                      </div>
                      <p className="text-xs text-[#8E8E9A] leading-relaxed font-sans pl-6">{fact.explanation}</p>
                    </div>

                    <div className="pt-3 border-t border-white/5 flex items-center justify-between text-[10px] text-[#63636E] font-mono">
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
            <Stack gap={16}>
              <div className="flex items-center gap-2 text-[#FFD60A]">
                <AlertTriangle className="w-4 h-4" />
                <Eyebrow>HONEST BOUNDARIES</Eyebrow>
              </div>
              <h2 className="text-lg font-bold text-white font-sans">Limits of anonymity</h2>

              <GlowCard intensity="low" className="p-6 border-l-4 border-l-[#FFD60A] bg-gradient-to-r from-[#FFD60A]/5 to-transparent">
                <ul className="space-y-3 text-xs text-[#ECECF1] font-sans">
                  {PRIVACY_LIMITS.map((limit, idx) => (
                    <li key={idx} className="flex items-start gap-2.5">
                      <span className="text-[#FFD60A] font-bold mt-0.5">&bull;</span>
                      <span className="leading-relaxed">{limit}</span>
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
