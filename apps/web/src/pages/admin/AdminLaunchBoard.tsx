import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Rocket,
  Radio,
  MessageSquare,
  Mail,
  Share2,
  Image,
  UserPlus,
  Search,
  Shield,
} from 'lucide-react';
import {
  Button,
  GlowCard,
  Badge,
  PageTransition,
  Page,
  Section,
  Stack,
  PageHeader,
  Eyebrow,
  useToast,
} from '../../components/ui';

interface FeatureFlags {
  voice_enabled: boolean;
  voice_teaser_enabled: boolean;
  stages_enabled: boolean;
  messages_enabled: boolean;
  email_notifications_enabled: boolean;
  share_cards_enabled: boolean;
  gifs_enabled: boolean;
  signups_enabled: boolean;
  indexing_enabled: boolean;
}

export function AdminLaunchBoard() {
  const toast = useToast();
  const queryClient = useQueryClient();

  const { data: flagsData } = useQuery<{ ok: boolean; flags: FeatureFlags }>({
    queryKey: ['admin', 'flags'],
    queryFn: async () => {
      const res = await fetch('/api/flags', { credentials: 'include' });
      return res.json();
    },
  });

  const toggleFlagMutation = useMutation({
    mutationFn: async ({ key, enabled }: { key: keyof FeatureFlags; enabled: boolean }) => {
      const res = await fetch(`/api/flags/${key}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ enabled }),
      });
      return res.json();
    },
    onSuccess: (_, variables) => {
      toast.success('Flag Updated', `Toggled ${variables.key} to ${variables.enabled ? 'ON' : 'OFF'}`);
      queryClient.invalidateQueries({ queryKey: ['admin', 'flags'] });
    },
    onError: (err: any) => {
      toast.danger('Toggle Failed', err.message);
    },
  });

  const flags = flagsData?.flags;

  const FLAG_ITEMS: Array<{
    key: keyof FeatureFlags;
    title: string;
    description: string;
    icon: any;
    recommended: boolean;
  }> = [
    {
      key: 'signups_enabled',
      title: 'Student Signups & OTP Verification',
      description: 'Allows verified @atria.edu students to create accounts and sign in.',
      icon: UserPlus,
      recommended: true,
    },
    {
      key: 'gifs_enabled',
      title: 'Family-Safe Animated GIF Picker',
      description: 'Enables GIF button in chat bar with curated G/PG-rated catalog.',
      icon: Image,
      recommended: true,
    },
    {
      key: 'voice_enabled',
      title: 'Live WebRTC Voice Channels',
      description: 'Ephemerally connects students via LiveKit WebRTC SFU.',
      icon: Radio,
      recommended: false,
    },
    {
      key: 'voice_teaser_enabled',
      title: 'Voice Rooms Teaser Banner',
      description: 'Displays a subtle teaser indicator on the rooms page when voice is off.',
      icon: Radio,
      recommended: false,
    },
    {
      key: 'stages_enabled',
      title: 'Scheduled Audio Stages',
      description: 'Allows campus moderation & live hosted stages.',
      icon: Radio,
      recommended: false,
    },
    {
      key: 'messages_enabled',
      title: '1-on-1 Direct Messaging (Pair-Up)',
      description: 'Private 1-on-1 conversations between matched classmates.',
      icon: MessageSquare,
      recommended: false,
    },
    {
      key: 'email_notifications_enabled',
      title: 'Email Notification Dispatch',
      description: 'Sends periodic campus activity digest emails.',
      icon: Mail,
      recommended: false,
    },
    {
      key: 'share_cards_enabled',
      title: 'Social Story Share Cards',
      description: 'Generates branded social preview cards for external sharing.',
      icon: Share2,
      recommended: false,
    },
    {
      key: 'landing_censor_name' as any,
      title: 'Obscure Campus Name in Headline (Atr*a)',
      description: 'Obscures the campus name as Atr*a with red glowing asterisk in the public hero headline.',
      icon: Shield,
      recommended: true,
    },
    {
      key: 'indexing_enabled',
      title: 'Public Search Engine Indexing',
      description: 'Controls robots.txt and X-Robots-Tag indexing directives.',
      icon: Search,
      recommended: false,
    },
  ];

  return (
    <PageTransition>
      <Page maxWidth="960" className="relative z-10 text-left font-sans">
        <Stack gap={32}>
          <PageHeader
            eyebrow="PRE-LAUNCH READINESS"
            title="Launch Control &amp; Feature Flags"
            description="Manage live feature availability across AtriaFiles without requiring server re-deployments."
          />

          {/* Launch Status Overview */}
          <Section>
            <GlowCard intensity="high" className="p-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <div className="w-11 h-11 rounded-xl bg-[#E5202F]/15 border border-[#E5202F]/30 text-[#E5202F] flex items-center justify-center shrink-0">
                    <Rocket className="w-6 h-6 animate-pulse" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-white font-sans">
                      Production Launch Configuration
                    </h3>
                    <p className="text-xs text-[#8E8E9A] mt-0.5 leading-relaxed font-sans">
                      Core text rooms (General Lounge &amp; Brutal Feedback), Confessions, and Project Collab are active. Experimental audio and private messaging are safely flagged for post-launch activation.
                    </p>
                  </div>
                </div>

                <Badge variant="accent" size="md" className="shrink-0">
                  READY FOR LAUNCH
                </Badge>
              </div>
            </GlowCard>
          </Section>

          {/* Feature Flags Grid */}
          <Section>
            <Stack gap={12}>
              <Eyebrow>ACTIVE FEATURE TOGGLES</Eyebrow>
              <h2 className="text-lg font-bold text-white font-sans">Module Availability</h2>

              <div className="space-y-3">
                {FLAG_ITEMS.map((item) => {
                  const isEnabled = flags ? Boolean(flags[item.key]) : false;
                  const Icon = item.icon;

                  return (
                    <GlowCard key={item.key} intensity="low" className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex items-start gap-3 min-w-0">
                        <div className={`p-2 rounded-xl shrink-0 ${isEnabled ? 'bg-[#30D158]/15 text-[#30D158]' : 'bg-white/5 text-[#8E8E9A]'}`}>
                          <Icon className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-white font-sans block">{item.title}</span>
                            <Badge variant={isEnabled ? 'accent' : 'neutral'} size="sm">
                              {isEnabled ? 'ON' : 'OFF'}
                            </Badge>
                          </div>
                          <p className="text-xs text-[#8E8E9A] mt-0.5 leading-relaxed font-sans">{item.description}</p>
                        </div>
                      </div>

                      <Button
                        variant={isEnabled ? 'danger' : 'primary'}
                        size="sm"
                        isLoading={toggleFlagMutation.isPending}
                        onClick={() => toggleFlagMutation.mutate({ key: item.key, enabled: !isEnabled })}
                        className="shrink-0 text-xs"
                      >
                        {isEnabled ? 'Turn OFF' : 'Turn ON'}
                      </Button>
                    </GlowCard>
                  );
                })}
              </div>
            </Stack>
          </Section>
        </Stack>
      </Page>
    </PageTransition>
  );
}
