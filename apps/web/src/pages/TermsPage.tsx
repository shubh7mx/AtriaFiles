import {
  PageTransition,
  Page,
  Stack,
  Text,
  GlowCard,
  AmbientBackground,
  Disclaimer,
} from '../components/ui';

export function TermsPage() {
  return (
    <PageTransition className="w-full text-left relative py-8">
      <AmbientBackground intensity="low" />

      <Page maxWidth="720" className="relative z-10">
        <Stack gap={24}>
          <div className="flex flex-col gap-2">
            <span className="text-xs font-sans uppercase tracking-[0.06em] text-[#E5202F] font-semibold">
              LEGAL CONTRACT
            </span>
            <h1 className="text-3xl font-sans text-white font-bold">Terms of Service</h1>
            <Text variant="caption" muted className="font-sans" data-meta="true">
              Version 1.0.0 &bull; Effective: 2026 Academic Session
            </Text>
          </div>

          <Disclaimer variant="full" />

          <GlowCard intensity="low" className="p-6 sm:p-8">
            <Stack gap={20} className="text-xs sm:text-sm text-[#ECECF1] leading-relaxed font-sans">
              <div>
                <h3 className="text-xs font-sans uppercase tracking-[0.06em] font-semibold text-white mb-1">
                  1. Acceptance of Terms
                </h3>
                <p className="text-[#8E8E9A]">
                  By accessing or using AtriaFiles, you agree to be bound by these Terms of Service. If you do not agree, you must not access the platform.
                </p>
              </div>

              <div>
                <h3 className="text-xs font-sans uppercase tracking-[0.06em] font-semibold text-white mb-1">
                  2. Eligibility &amp; Age Requirement (18+)
                </h3>
                <p className="text-[#8E8E9A]">
                  You must be at least 18 years old and hold a verified institution email address or authorized invite code to access the platform.
                </p>
              </div>

              <div>
                <h3 className="text-xs font-sans uppercase tracking-[0.06em] font-semibold text-white mb-1">
                  3. Community Standards &amp; Non-Negotiable Boundaries
                </h3>
                <p className="text-[#8E8E9A]">
                  Zero harassment, no doxxing, no hate speech, and no unauthorized disclosure of personal identification numbers or private contact details.
                </p>
              </div>

              <div>
                <h3 className="text-xs font-sans uppercase tracking-[0.06em] font-semibold text-white mb-1">
                  4. Account Suspension &amp; Moderation
                </h3>
                <p className="text-[#8E8E9A]">
                  Operators reserve the right to suspend or terminate access for violations of community safety rules, and to moderate or remove unlawful content.
                </p>
              </div>
            </Stack>
          </GlowCard>
        </Stack>
      </Page>
    </PageTransition>
  );
}
