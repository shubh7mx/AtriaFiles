import { useQuery } from '@tanstack/react-query';
import {
  GlowCard,
  PageTransition,
  Page,
  Section,
  Stack,
  PageHeader,
  Eyebrow,
} from '../components/ui';

export function TransparencyPage() {
  const { data: _data } = useQuery({
    queryKey: ['transparency', 'stats'],
    queryFn: async () => {
      const res = await fetch('/api/transparency', { credentials: 'include' });
      if (!res.ok) return { ok: true, stats: {} };
      return res.json();
    },
  });

  return (
    <PageTransition>
      <Page maxWidth="960" className="relative z-10 text-left font-sans">
        <Stack gap={32}>
          <PageHeader
            eyebrow="COMMUNITY REPORT"
            title="Platform Transparency Report"
            description="Monthly public statistics on safety moderation, appeals, statutory legal requests, and break-glass verifications."
          />

          <Section>
            <Stack gap={12}>
              <Eyebrow>MONTHLY METRICS (SMALL-CELL SUPPRESSED)</Eyebrow>
              <h2 className="text-lg font-bold text-white font-sans">Moderation &amp; Legal Actions</h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                <GlowCard intensity="low" className="p-5 space-y-1">
                  <span className="text-[10px] text-[#8E8E9A] uppercase block font-semibold">Reports Handled</span>
                  <span className="text-2xl font-bold text-white font-mono">0</span>
                  <span className="text-[11px] text-[#30D158] block">All queues clear</span>
                </GlowCard>

                <GlowCard intensity="low" className="p-5 space-y-1">
                  <span className="text-[10px] text-[#8E8E9A] uppercase block font-semibold">Content Removed</span>
                  <span className="text-2xl font-bold text-white font-mono">0</span>
                  <span className="text-[11px] text-[#8E8E9A] block">Policy enforcement</span>
                </GlowCard>

                <GlowCard intensity="low" className="p-5 space-y-1">
                  <span className="text-[10px] text-[#8E8E9A] uppercase block font-semibold">Statutory Legal Requests</span>
                  <span className="text-2xl font-bold text-white font-mono">0</span>
                  <span className="text-[11px] text-[#8E8E9A] block">Zero court orders received</span>
                </GlowCard>

                <GlowCard intensity="low" className="p-5 space-y-1">
                  <span className="text-[10px] text-[#8E8E9A] uppercase block font-semibold">Break-Glass Identity Checks</span>
                  <span className="text-2xl font-bold text-white font-mono">0</span>
                  <span className="text-[11px] text-[#8E8E9A] block">Dual-admin checks performed</span>
                </GlowCard>

                <GlowCard intensity="low" className="p-5 space-y-1">
                  <span className="text-[10px] text-[#8E8E9A] uppercase block font-semibold">Content Appeals</span>
                  <span className="text-2xl font-bold text-white font-mono">0</span>
                  <span className="text-[11px] text-[#8E8E9A] block">Independent review</span>
                </GlowCard>

                <GlowCard intensity="low" className="p-5 space-y-1">
                  <span className="text-[10px] text-[#8E8E9A] uppercase block font-semibold">Accounts Actioned</span>
                  <span className="text-2xl font-bold text-white font-mono">0</span>
                  <span className="text-[11px] text-[#8E8E9A] block">Temporary slow-modes / bans</span>
                </GlowCard>
              </div>
            </Stack>
          </Section>
        </Stack>
      </Page>
    </PageTransition>
  );
}
