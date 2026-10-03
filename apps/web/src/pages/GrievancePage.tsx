import { useState } from 'react';
import {
  PageTransition,
  Page,
  Stack,
  Text,
  GlowCard,
  AmbientBackground,
  Button,
  Input,
  Textarea,
  useToast,
  Disclaimer,
} from '../components/ui';

export function GrievancePage() {
  const toast = useToast();
  const [ticketType, setTicketType] = useState('general');
  const [targetUrl, setTargetUrl] = useState('');
  const [replyEmail, setReplyEmail] = useState('');
  const [details, setDetails] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedTicketId, setSubmittedTicketId] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyEmail.includes('@') || !details.trim()) {
      toast.danger('Missing Fields', 'Please provide a valid email and details.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/reports/grievance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ticketType,
          targetUrl,
          replyEmail,
          details,
        }),
      });

      const data = await res.json();
      setIsSubmitting(false);

      if (res.ok && data.ticketId) {
        setSubmittedTicketId(data.ticketId);
        toast.success('Grievance Submitted', 'An acknowledgment has been dispatched.');
      } else {
        toast.danger('Submission Failed', data.error || 'Failed to submit grievance.');
      }
    } catch {
      setIsSubmitting(false);
      toast.danger('Error', 'Network error during submission.');
    }
  };

  return (
    <PageTransition className="w-full text-left relative py-8">
      <AmbientBackground intensity="low" />

      <Page maxWidth="720" className="relative z-10">
        <Stack gap={24}>
          <div className="flex flex-col gap-2">
            <span className="text-xs font-sans uppercase tracking-[0.06em] text-[#E5202F] font-semibold">
              STATUTORY REDRESSAL
            </span>
            <h1 className="text-3xl font-sans text-white font-bold">Grievance Redressal Portal</h1>
            <Text variant="caption" muted className="font-sans" data-meta="true">
              SLA: 24h Acknowledgment &bull; Urgent Takedown within 24h &bull; Standard Resolution within 15d
            </Text>
          </div>

          {submittedTicketId ? (
            <GlowCard intensity="medium" className="p-6 sm:p-8 text-center space-y-4">
              <div className="w-12 h-12 rounded-full bg-[#30D158]/10 text-[#30D158] flex items-center justify-center mx-auto text-xl font-bold">
                ✓
              </div>
              <h2 className="text-xl font-bold text-white font-sans">Grievance Ticket Created</h2>
              <p className="text-sm text-[#ECECF1]">
                Your reference ID is <strong className="font-mono text-white">{submittedTicketId}</strong>.
              </p>
              <p className="text-xs text-[#8E8E9A] leading-relaxed">
                An acknowledgment notice has been sent to your email. Urgent complaints are prioritized for review within 24 hours.
              </p>
            </GlowCard>
          ) : (
            <GlowCard intensity="low" className="p-6">
              <form onSubmit={handleSubmit} className="space-y-5">
                <div className="space-y-1.5">
                  <label className="text-xs font-mono text-[#8E8E9A] uppercase font-bold">Complaint Type</label>
                  <select
                    value={ticketType}
                    onChange={(e) => setTicketType(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl bg-white/[0.04] border border-white/10 text-white text-sm font-sans focus:border-[#E5202F] outline-none"
                  >
                    <option value="general" className="bg-[#121218]">General Grievance</option>
                    <option value="urgent_imagery" className="bg-[#121218]">Non-Consensual Intimate Imagery (24h SLA)</option>
                    <option value="impersonation" className="bg-[#121218]">Impersonation or Doxxing (24h SLA)</option>
                    <option value="copyright" className="bg-[#121218]">Copyright / IP Infringement</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-mono text-[#8E8E9A] uppercase font-bold">Content URL or Location</label>
                  <Input
                    placeholder="https://atriafiles.social/confessions or Room Name"
                    value={targetUrl}
                    onChange={(e) => setTargetUrl(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-mono text-[#8E8E9A] uppercase font-bold">Your Email (for formal replies)</label>
                  <Input
                    type="email"
                    placeholder="complainant@example.com"
                    value={replyEmail}
                    onChange={(e) => setReplyEmail(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-mono text-[#8E8E9A] uppercase font-bold">Details & Explanation</label>
                  <Textarea
                    rows={5}
                    placeholder="Please explain the concern, specifying why this content violates community guidelines or law."
                    value={details}
                    onChange={(e) => setDetails(e.target.value)}
                  />
                </div>

                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  isLoading={isSubmitting}
                  className="w-full h-12 shadow-[0_0_20px_rgba(229,32,47,0.35)]"
                >
                  Submit Formal Grievance
                </Button>
              </form>
            </GlowCard>
          )}

          <div className="pt-4">
            <Disclaimer variant="full" />
          </div>
        </Stack>
      </Page>
    </PageTransition>
  );
}
