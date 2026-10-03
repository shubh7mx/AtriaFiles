import {
  PageTransition,
  Page,
  Stack,
  Text,
  GlowCard,
  AmbientBackground,
  Disclaimer,
} from '../components/ui';

export function SecurityPolicyPage() {
  return (
    <PageTransition className="w-full text-left relative py-8">
      <AmbientBackground intensity="low" />

      <Page maxWidth="720" className="relative z-10">
        <Stack gap={24}>
          <div className="flex flex-col gap-2">
            <span className="text-xs font-sans uppercase tracking-[0.06em] text-[#E5202F] font-semibold">
              VULNERABILITY DISCLOSURE
            </span>
            <h1 className="text-3xl font-sans text-white font-bold">Security Policy</h1>
            <Text variant="caption" muted className="font-sans" data-meta="true">
              RFC 9116 &bull; Effective: 2026 Academic Session
            </Text>
          </div>

          <Disclaimer variant="full" />

          <GlowCard intensity="low" className="p-6 sm:p-8">
            <Stack gap={20} className="text-xs sm:text-sm text-[#ECECF1] leading-relaxed font-sans">
              <div>
                <h3 className="text-xs font-sans uppercase tracking-[0.06em] font-semibold text-white mb-1">
                  1. Responsible Disclosure
                </h3>
                <p className="text-[#8E8E9A]">
                  If you discover a security vulnerability in AtriaFiles, please report it directly to{' '}
                  <a href="mailto:security@atriafiles.social" className="text-[#FF5A66] hover:underline font-semibold">
                    security@atriafiles.social
                  </a>
                  . We acknowledge reports within 3 business days.
                </p>
              </div>

              <div>
                <h3 className="text-xs font-sans uppercase tracking-[0.06em] font-semibold text-white mb-1">
                  2. Scope &amp; Rules of Engagement
                </h3>
                <p className="text-[#8E8E9A]">
                  Testing is strictly limited to proof-of-concept verification. Do not access or extract student data, do not attempt denial-of-service, and do not perform social engineering attacks.
                </p>
              </div>

              <div>
                <h3 className="text-xs font-sans uppercase tracking-[0.06em] font-semibold text-white mb-1">
                  3. Prohibited Automated Scraping &amp; AI Training
                </h3>
                <p className="text-[#8E8E9A]">
                  Automated scraping, bulk content harvesting, attempts to correlate or deanonymize student identities, and training artificial intelligence models on community submissions are strictly forbidden.
                </p>
              </div>

              <div id="thanks" className="pt-2 border-t border-white/10">
                <h3 className="text-xs font-sans uppercase tracking-[0.06em] font-semibold text-white mb-1">
                  4. Security Acknowledgments
                </h3>
                <p className="text-[#8E8E9A]">
                  We thank all independent researchers who conduct responsible, ethical security disclosures to keep our student community safe.
                </p>
              </div>
            </Stack>
          </GlowCard>
        </Stack>
      </Page>
    </PageTransition>
  );
}
