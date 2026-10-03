import {
  PageTransition,
  Page,
  Stack,
  Text,
  Label,
  GlowCard,
  AmbientBackground,
} from '../components/ui';

export function PrivacyPage() {
  return (
    <PageTransition className="w-full text-left relative">
      <AmbientBackground intensity="low" />

      <Page maxWidth="720" className="relative z-10">
        <Stack gap={24}>
          <Stack gap={4}>
            <Label variant="eyebrow">HONEST PRIVACY SPECIFICATION</Label>
            <h1 className="type-h1 font-sans text-white font-bold">Your Name Stays Hidden</h1>
            <Text variant="caption" muted className="font-sans" data-meta="true">
              Last updated: 2026 Academic Session
            </Text>
          </Stack>

          <GlowCard intensity="low" className="p-6">
            <Stack gap={20} className="text-xs sm:text-sm text-[#ECECF1] leading-relaxed font-sans">
              <div>
                <h3 className="text-xs font-sans uppercase tracking-[0.06em] font-semibold text-white mb-1">
                  1. Email Hashing &amp; Disposal (Non-Negotiable)
                </h3>
                <p className="text-[#8E8E9A]">
                  We only store a scrambled hash of your email, never the address itself. When you authenticate with your college email, it is immediately converted to a scrambled hash made with a secret key on the server. Your raw email address is never written to disk, databases, access logs, or error traces.
                </p>
              </div>

              <div>
                <h3 className="text-xs font-sans uppercase tracking-[0.06em] font-semibold text-white mb-1">
                  2. Immediate Roll Number Disposal
                </h3>
                <p className="text-[#8E8E9A]">
                  During student verification, USN patterns (e.g. <code data-meta="true">1AT24CS048</code>) are analyzed solely to extract your entering cohort batch (<code data-meta="true">2024</code>) and academic department (<code data-meta="true">CS</code>). The sequential roll number is permanently discarded in memory and never stored anywhere.
                </p>
              </div>

              <div>
                <h3 className="text-xs font-sans uppercase tracking-[0.06em] font-semibold text-white mb-1">
                  3. Cohort Tags &amp; 25-Member Anonymity Floor
                </h3>
                <p className="text-[#8E8E9A]">
                  Cohort tags (like <code data-meta="true">'24 · CS</code>) are completely optional and disabled by default. When enabled, tags only show in rooms that permit them (never in Confessions or Brutal Feedback). If a cohort has fewer than 25 verified members, department codes are automatically hidden to prevent deanonymization.
                </p>
              </div>

              <div>
                <h3 className="text-xs font-sans uppercase tracking-[0.06em] font-semibold text-white mb-1">
                  4. Faculty Boundaries
                </h3>
                <p className="text-[#8E8E9A]">
                  Faculty accounts are strictly restricted to public spaces like General Lounge and Collab. Faculty accounts are blocked from viewing or participating in Confessions, Brutal Feedback, and direct messages with students.
                </p>
              </div>

              <div>
                <h3 className="text-xs font-sans uppercase tracking-[0.06em] font-semibold text-white mb-1">
                  5. Invite Code Upgrades
                </h3>
                <p className="text-[#8E8E9A]">
                  First-year students entering via invite codes can later verify their official college email. On successful verification, the temporary personal email hash is completely replaced with the college email hash in a single atomic transaction.
                </p>
              </div>
            </Stack>
          </GlowCard>
        </Stack>
      </Page>
    </PageTransition>
  );
}
