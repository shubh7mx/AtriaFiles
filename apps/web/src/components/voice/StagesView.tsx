import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Mic,
  Calendar,
  Clock,
  Users,
  Plus,
  Radio,
  ShieldAlert,
} from 'lucide-react';
import {
  Button,
  GlowCard,
  Badge,
  UserAvatar,
  SheetModal,
  Input,
  Textarea,
  useToast,
  Eyebrow,
} from '../../components/ui';
import { useVoice } from '../../lib/voiceContext';
import { STAGE_CATEGORIES, type StageDto } from '@atrifiles/shared';

interface VoiceChannelDto {
  id: string;
  slug: string;
  name: string;
  description: string;
  isDefault: boolean;
  maxParticipants: number;
  activeParticipantCount: number;
  sampleParticipants?: Array<{ handle: string; avatarConfig?: any }>;
  canJoin: boolean;
  reasonCode: string | null;
  unlockAt: string | null;
}

export const StagesView: React.FC = () => {
  const toast = useToast();
  const queryClient = useQueryClient();
  const { isInCall, joinChannel } = useVoice();

  const [isRequestModalOpen, setIsRequestModalOpen] = useState(false);
  const [isPreJoinConsentOpen, setIsPreJoinConsentOpen] = useState(false);
  const [pendingJoinTarget, setPendingJoinTarget] = useState<{ slug: string; name: string } | null>(null);
  const [voiceConsentChecked, setVoiceConsentChecked] = useState(false);

  // Form states
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<string>(STAGE_CATEGORIES[0]);
  const [startsAt, setStartsAt] = useState('');
  const [durationMinutes] = useState(60);
  const [rulesChecked, setRulesChecked] = useState(false);

  // Fetch Voice Channels with 2s live polling for presence
  const { data: voiceChannelsData } = useQuery<{ ok: boolean; channels: VoiceChannelDto[] }>({
    queryKey: ['voice', 'channels'],
    queryFn: async () => {
      const res = await fetch('/api/voice/channels', { credentials: 'include' });
      return res.json();
    },
    refetchInterval: 2000,
  });

  // Fetch Stages
  const { data } = useQuery<{ ok: boolean; stages: StageDto[] }>({
    queryKey: ['stages', 'all'],
    queryFn: async () => {
      const res = await fetch('/api/stages', { credentials: 'include' });
      return res.json();
    },
    refetchInterval: 5000,
  });

  const requestStageMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/stages/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          title,
          description,
          category,
          startsAt: new Date(startsAt).toISOString(),
          durationMinutes,
          rulesAcknowledged: true,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to request stage');
      return json;
    },
    onSuccess: () => {
      toast.success('Stage Requested', 'Your stage has been submitted for review.');
      setIsRequestModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ['stages'] });
      setTitle('');
      setDescription('');
      setStartsAt('');
    },
    onError: (err: any) => {
      toast.danger('Request Failed', err.message);
    },
  });

  const toggleReminderMutation = useMutation({
    mutationFn: async (stageId: string) => {
      const res = await fetch(`/api/stages/${stageId}/remind`, {
        method: 'POST',
        credentials: 'include',
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['stages'] });
    },
  });

  const generalVoiceChannel = voiceChannelsData?.channels?.find((c) => c.slug === 'general');
  const activeCount = generalVoiceChannel?.activeParticipantCount || 0;
  const samples = generalVoiceChannel?.sampleParticipants || [];

  const stagesList = data?.stages || [];
  const liveStages = stagesList.filter((s) => s.status === 'live');
  const upcomingStages = stagesList.filter((s) => s.status === 'approved');

  const handleStartJoinFlow = (slug: string, name: string) => {
    setPendingJoinTarget({ slug, name });
    setIsPreJoinConsentOpen(true);
  };

  const handleConfirmJoin = async () => {
    if (!pendingJoinTarget) return;
    setIsPreJoinConsentOpen(false);
    const result = await joinChannel(pendingJoinTarget.slug, pendingJoinTarget.name);
    if (!result.ok) {
      toast.danger('Voice Error', result.error || 'Could not connect to voice channel.');
    } else {
      toast.success('Connected to Voice', `Joined ${pendingJoinTarget.name}`);
    }
  };

  return (
    <div className="flex flex-col gap-6 text-left font-sans">
      {/* Top Banner with Default General Voice Drop-In */}
      <GlowCard intensity="high" className="p-6 text-left relative overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-[#E5202F]/15 border border-[#E5202F]/30 text-[#E5202F] flex items-center justify-center shrink-0">
              <Radio className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-[#E5202F] uppercase tracking-[0.06em]">
                  24/7 CAMPUS VOICE
                </span>
                <Badge variant={activeCount > 0 ? 'accent' : 'neutral'} size="sm">
                  {activeCount > 0 ? `${activeCount} ONLINE` : 'LIVE'}
                </Badge>
              </div>
              <h3 className="text-lg font-bold text-white font-sans mt-0.5">
                General Lounge Voice
              </h3>
              <p className="text-xs text-[#8E8E9A] leading-relaxed max-w-md mt-1">
                Drop in anytime to chat with fellow campus students. Audio-only, unrecorded, and real-time.
              </p>

              {/* Authoritative Live Presence Avatar Stack: Deduped users only */}
              {activeCount > 0 && (
                <div className="flex items-center gap-2 mt-2.5">
                  <div className="flex items-center -space-x-2 overflow-hidden">
                    {samples.slice(0, 3).map((sp) => (
                      <UserAvatar
                        key={sp.handle}
                        name={sp.handle}
                        config={sp.avatarConfig}
                        size="xs"
                        className="ring-2 ring-[#07070A]"
                      />
                    ))}
                  </div>
                  <span className="text-[11px] font-semibold text-[#30D158] font-sans" data-meta="true">
                    {activeCount > 3
                      ? `... +${activeCount - 3} others in voice`
                      : activeCount === 1
                        ? '1 person listening'
                        : `${activeCount} listening in voice`}
                  </span>
                </div>
              )}
            </div>
          </div>

          <Button
            variant="primary"
            size="md"
            leftIcon={<Mic className="w-4 h-4" />}
            onClick={() => handleStartJoinFlow('general', 'General Lounge Voice')}
            disabled={isInCall || (generalVoiceChannel ? !generalVoiceChannel.canJoin : false)}
            className="shadow-[0_0_20px_rgba(229,32,47,0.35)] shrink-0"
          >
            {isInCall
              ? 'Connected'
              : generalVoiceChannel && !generalVoiceChannel.canJoin
                ? 'Voice unavailable'
                : 'Join Voice'}
          </Button>
        </div>
      </GlowCard>

      {/* Stage Request CTA Header */}
      <div className="flex items-center justify-between pt-2">
        <div>
          <Eyebrow>SCHEDULED AUDIO EVENTS</Eyebrow>
          <h2 className="text-xl font-bold text-white font-sans">Campus Stages</h2>
        </div>

        <Button
          variant="secondary"
          size="sm"
          leftIcon={<Plus className="w-4 h-4" />}
          onClick={() => setIsRequestModalOpen(true)}
        >
          Request Stage
        </Button>
      </div>

      {/* Live Stages Section */}
      {liveStages.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#30D158] font-sans uppercase tracking-[0.06em]">
            <span className="w-2 h-2 rounded-full bg-[#30D158] animate-pulse" />
            <span>Happening Now</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {liveStages.map((stage) => (
              <GlowCard key={stage.id} intensity="high" className="p-5 text-left flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Badge variant="accent" size="sm">
                      {stage.category}
                    </Badge>
                    <span className="text-xs text-[#30D158] font-semibold flex items-center gap-1" data-meta="true">
                      <Users className="w-3.5 h-3.5" />
                      {stage.peakListeners || 1} listening
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-white font-sans">{stage.title}</h3>
                  <p className="text-xs text-[#8E8E9A] line-clamp-2">{stage.description}</p>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-white/10">
                  <div className="flex items-center gap-2">
                    <UserAvatar name={stage.hostHandle} size="xs" />
                    <span className="text-xs text-white font-semibold">@{stage.hostHandle}</span>
                  </div>

                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => handleStartJoinFlow(`stage_${stage.id}`, stage.title)}
                  >
                    Join Stage
                  </Button>
                </div>
              </GlowCard>
            ))}
          </div>
        </div>
      )}

      {/* Upcoming Stages List */}
      <div className="space-y-3">
        <span className="text-xs font-semibold text-[#8E8E9A] uppercase tracking-[0.06em]">
          Upcoming Scheduled Events
        </span>

        {upcomingStages.length === 0 ? (
          <GlowCard intensity="low" className="p-8 text-center space-y-3">
            <Calendar className="w-8 h-8 text-[#8E8E9A]/40 mx-auto" />
            <p className="text-xs text-[#8E8E9A]">
              No stages scheduled. Be the first to host a tech talk or placement session.
            </p>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setIsRequestModalOpen(true)}
            >
              Host a Stage
            </Button>
          </GlowCard>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {upcomingStages.map((stage) => (
              <GlowCard key={stage.id} intensity="low" className="p-5 text-left flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Badge variant="neutral" size="sm">
                      {stage.category}
                    </Badge>
                    <span className="text-xs text-[#8E8E9A] flex items-center gap-1" data-meta="true">
                      <Clock className="w-3.5 h-3.5" />
                      {new Date(stage.startsAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-white font-sans">{stage.title}</h3>
                  <p className="text-xs text-[#8E8E9A] line-clamp-2">{stage.description}</p>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-white/5">
                  <div className="flex items-center gap-2">
                    <UserAvatar name={stage.hostHandle} size="xs" />
                    <span className="text-xs text-white font-semibold">@{stage.hostHandle}</span>
                  </div>

                  <Button
                    variant={stage.hasReminder ? 'secondary' : 'primary'}
                    size="sm"
                    onClick={() => toggleReminderMutation.mutate(stage.id)}
                    className="text-xs"
                  >
                    {stage.hasReminder ? 'Reminding' : 'Remind Me'}
                  </Button>
                </div>
              </GlowCard>
            ))}
          </div>
        )}
      </div>

      {/* Pre-Join Voice Safety Warning Modal */}
      <SheetModal
        isOpen={isPreJoinConsentOpen}
        onClose={() => setIsPreJoinConsentOpen(false)}
        title="Voice Channel Safety Charter"
      >
        <div className="space-y-4 text-left font-sans">
          <div className="p-4 rounded-xl bg-white/[0.03] border border-white/10 space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-[#FFD60A]">
              <ShieldAlert className="w-4 h-4" />
              <span>Safety &amp; Privacy Rules</span>
            </div>
            <p className="text-xs text-[#ECECF1] leading-relaxed">
              Your voice can identify you. Nothing is recorded. Everyone in the channel can hear you and see that you are in it. Do not share personal details, phone numbers, or passwords.
            </p>
          </div>

          <label className="flex items-start gap-2.5 p-3 rounded-xl bg-white/[0.02] border border-white/10 cursor-pointer">
            <input
              type="checkbox"
              checked={voiceConsentChecked}
              onChange={(e) => setVoiceConsentChecked(e.target.checked)}
              className="mt-0.5"
            />
            <span className="text-xs text-[#8E8E9A] leading-relaxed">
              I understand that voice is real-time, everyone can see I am in it, and I agree to community rules.
            </span>
          </label>

          <Button
            type="button"
            variant="primary"
            size="lg"
            disabled={!voiceConsentChecked}
            onClick={handleConfirmJoin}
            className="w-full shadow-[0_0_20px_rgba(229,32,47,0.35)]"
          >
            Enter Voice Channel
          </Button>
        </div>
      </SheetModal>

      {/* Request Stage Modal */}
      <SheetModal
        isOpen={isRequestModalOpen}
        onClose={() => setIsRequestModalOpen(false)}
        title="Request a Campus Stage"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            requestStageMutation.mutate();
          }}
          className="space-y-4 text-left font-sans"
        >
          <div className="space-y-1.5">
            <label className="text-xs font-sans uppercase tracking-[0.06em] text-[#8E8E9A] font-semibold">
              Event Title
            </label>
            <Input
              placeholder="e.g. Placement Prep & Mock Interviews"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-sans uppercase tracking-[0.06em] text-[#8E8E9A] font-semibold">
              Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as any)}
              className="w-full h-11 px-3 rounded-xl bg-white/[0.04] border border-white/10 text-white text-sm font-sans focus:border-[#E5202F] outline-none"
            >
              {STAGE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat} className="bg-[#121218]">
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-sans uppercase tracking-[0.06em] text-[#8E8E9A] font-semibold">
              Start Date &amp; Time (At least 24h ahead)
            </label>
            <Input
              type="datetime-local"
              value={startsAt}
              onChange={(e) => setStartsAt(e.target.value)}
              required
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-sans uppercase tracking-[0.06em] text-[#8E8E9A] font-semibold">
              Description &amp; Agenda
            </label>
            <Textarea
              rows={3}
              placeholder="What will be discussed? Who should attend?"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <label className="flex items-start gap-2.5 p-3 rounded-xl bg-white/[0.02] border border-white/10 cursor-pointer">
            <input
              type="checkbox"
              checked={rulesChecked}
              onChange={(e) => setRulesChecked(e.target.checked)}
              className="mt-0.5"
            />
            <span className="text-xs text-[#ECECF1] leading-relaxed">
              I acknowledge that voice is live and unrecorded. As host, I agree to moderate the stage and adhere to campus safety guidelines.
            </span>
          </label>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            disabled={!rulesChecked || !title || !startsAt || requestStageMutation.isPending}
            isLoading={requestStageMutation.isPending}
            className="w-full shadow-[0_0_20px_rgba(229,32,47,0.35)]"
          >
            Submit for Review
          </Button>
        </form>
      </SheetModal>
    </div>
  );
};
