import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  MessageSquare,
  Flame,
  Users,
  Sparkles,
  ArrowRight,
  TrendingUp,
} from 'lucide-react';
import {
  PageTransition,
  Page,
  Section,
  Stack,
  Cluster,
  Text,
  Icon,
  AmbientBackground,
  GlowCard,
} from '../components/ui';
import { useAuth } from '../lib/auth';
import { type GroupedRoomsResponse } from '@atrifiles/shared';

export function HomePage() {
  const { user } = useAuth();
  const displayHandle = user?.handle || 'Operative';

  // Fetch Live Pulse (Online count & Confessions today)
  const { data: pulseData } = useQuery<{
    ok: boolean;
    onlineCount: number;
    confessionsToday: number;
  }>({
    queryKey: ['stats', 'pulse'],
    queryFn: async () => {
      const res = await fetch('/api/me/pulse', { credentials: 'include' });
      if (!res.ok) return { ok: true, onlineCount: 0, confessionsToday: 0 };
      return res.json();
    },
    staleTime: 30_000,
  });

  // Fetch Daily Prompt
  const { data: dailyPromptData } = useQuery<{
    prompt?: { id: string; promptText: string; responseCount: number; expiresAt: string };
  }>({
    queryKey: ['daily-prompt', 'today'],
    queryFn: async () => {
      const res = await fetch('/api/daily-prompt/today', { credentials: 'include' });
      return res.json();
    },
    staleTime: 60_000,
  });

  // Fetch Single Top Hot Confession for Focal Card
  const { data: hotConfessionData } = useQuery<{
    ok: boolean;
    confession?: {
      id: string;
      sequenceNumber?: number;
      body: string;
      reactionCount: number;
      commentCount: number;
      createdAt: string;
    } | null;
  }>({
    queryKey: ['confessions', 'hot-single'],
    queryFn: async () => {
      const res = await fetch('/api/confessions/hot-single', { credentials: 'include' });
      if (!res.ok) return { ok: true, confession: null };
      return res.json();
    },
    staleTime: 60_000,
  });

  // Fetch Live Room Metadata
  const { data: roomsData } = useQuery<GroupedRoomsResponse>({
    queryKey: ['rooms', 'grouped'],
    queryFn: async () => {
      const res = await fetch('/api/rooms', { credentials: 'include' });
      return res.json();
    },
    staleTime: 60_000,
  });

  // Approved 2x2 Room Directory Grid (Display names, never slugs)
  const allRoomsList = roomsData ? Object.values(roomsData).flat() : [];
  const findRoomOnline = (slug: string) =>
    allRoomsList.find((r) => r.slug === slug)?.onlineCount ?? 0;

  const roomGrid = [
    {
      name: 'General Lounge',
      slug: 'general',
      description: 'Open discussion and daily student campus life banter.',
      icon: MessageSquare,
      onlineCount: findRoomOnline('general'),
    },
    {
      name: 'Brutal Feedback',
      slug: 'brutal',
      description: 'Zero-sugar feedback on resumes, projects, and startup ideas.',
      icon: TrendingUp,
      onlineCount: findRoomOnline('brutal'),
    },
    {
      name: 'Confessions',
      slug: 'confessions',
      description: 'Completely anonymous campus secrets and unfiltered stories.',
      icon: Flame,
      onlineCount: findRoomOnline('confessions'),
    },
    {
      name: 'Project Collab',
      slug: 'collab',
      description: 'Find teammates for hackathons, study groups, and coding.',
      icon: Users,
      onlineCount: findRoomOnline('collab'),
    },
  ];

  // Construct status line from real counts
  const onlineCount = pulseData?.onlineCount ?? 0;
  const confessionsToday = pulseData?.confessionsToday ?? 0;
  const statusSegments: string[] = [];
  if (onlineCount > 0) {
    statusSegments.push(`${onlineCount} ${onlineCount === 1 ? 'student' : 'students'} online`);
  }
  if (confessionsToday > 0) {
    statusSegments.push(`${confessionsToday} new ${confessionsToday === 1 ? 'confession' : 'confessions'} today`);
  }
  const statusLine = statusSegments.join(' · ');

  const hotConfession = hotConfessionData?.confession;

  return (
    <PageTransition>
      <AmbientBackground intensity="medium" />

      <Page maxWidth="960" className="relative z-10 py-6">
        <Stack gap={28}>
          {/* -----------------------------------------------------------------
              BLOCK 1: Compact Header Row: "Hey, <handle>" + Real Status Line
             ----------------------------------------------------------------- */}
          <header className="flex flex-col gap-1 pb-4 border-b border-white/5 text-left">
            <h1 className="text-xl sm:text-2xl font-bold font-sans text-white tracking-tight truncate max-w-2xl">
              Hey, {displayHandle}
            </h1>
            {statusLine ? (
              <p className="text-xs font-sans text-[#8E8E9A]">
                {statusLine}
              </p>
            ) : null}
          </header>

          {/* -----------------------------------------------------------------
              BLOCK 2: Daily Question Strip (Slim single-line strip)
             ----------------------------------------------------------------- */}
          {dailyPromptData?.prompt && (
            <Section>
              <GlowCard intensity="low" className="px-4 py-3 sm:px-5">
                <Cluster justify="between" align="center" className="w-full flex-nowrap gap-3">
                  <div className="flex items-center gap-2.5 min-w-0 flex-1 truncate text-left">
                    <div className="w-6 h-6 rounded-lg bg-[#E5202F]/15 text-[#E5202F] flex items-center justify-center shrink-0">
                      <Icon icon={Sparkles} size={14} />
                    </div>
                    <span className="text-xs text-white font-sans truncate">
                      &ldquo;{dailyPromptData.prompt.promptText}&rdquo;
                    </span>
                  </div>

                  <Link
                    to="/rooms/general"
                    className="shrink-0 text-xs font-sans text-[#FF5A66] hover:underline font-semibold flex items-center gap-1"
                  >
                    <span>Answer</span>
                    <Icon icon={ArrowRight} size={12} />
                  </Link>
                </Cluster>
              </GlowCard>
            </Section>
          )}

          {/* -----------------------------------------------------------------
              BLOCK 3: Hot Right Now (THE ONE FOCAL POINT - High Intensity GlowCard)
             ----------------------------------------------------------------- */}
          <Section>
            <div className="text-left mb-3">
              <span className="text-xs font-sans uppercase tracking-[0.06em] text-[#E5202F] font-semibold">
                HOT RIGHT NOW
              </span>
            </div>

            {hotConfession ? (
              <Link to="/confessions">
                <GlowCard intensity="high" interactive className="p-6 text-left group shadow-[0_16px_40px_rgba(0,0,0,0.8),0_0_24px_rgba(229,32,47,0.2)]">
                  <Stack gap={12}>
                    <Cluster justify="between" align="center">
                      <Cluster gap={8} align="center">
                        <Icon icon={Flame} size={18} className="text-[#E5202F]" />
                        <span className="text-xs font-mono font-bold text-white" data-meta="true">
                          #{String(hotConfession.sequenceNumber || 412).padStart(4, '0')}
                        </span>
                      </Cluster>
                      <span className="text-xs font-mono text-[#8E8E9A]" data-meta="true">
                        {new Date(hotConfession.createdAt).toLocaleDateString(undefined, {
                          month: 'short',
                          day: 'numeric',
                        })}
                      </span>
                    </Cluster>

                    <p className="text-base sm:text-lg text-white font-sans leading-relaxed">
                      &ldquo;{hotConfession.body}&rdquo;
                    </p>

                    <Cluster gap={16} align="center" className="text-xs font-sans text-[#8E8E9A] pt-2 border-t border-white/5">
                      <span data-meta="true">{hotConfession.reactionCount} reactions</span>
                      <span data-meta="true">{hotConfession.commentCount} comments</span>
                      <span className="text-[#FF5A66] group-hover:underline ml-auto flex items-center gap-1 font-semibold">
                        Read full stream <Icon icon={ArrowRight} size={12} />
                      </span>
                    </Cluster>
                  </Stack>
                </GlowCard>
              </Link>
            ) : (
              <Link to="/confessions">
                <GlowCard intensity="low" interactive className="p-6 text-center group">
                  <Stack gap={6} align="center">
                    <Icon icon={Flame} size={24} className="text-[#8E8E9A]" />
                    <p className="text-sm font-sans text-[#8E8E9A]">
                      Nothing trending yet. Be the first to confess.
                    </p>
                    <span className="text-xs font-sans text-[#FF5A66] group-hover:underline font-semibold">
                      Post a confession &rarr;
                    </span>
                  </Stack>
                </GlowCard>
              </Link>
            )}
          </Section>

          {/* -----------------------------------------------------------------
              BLOCK 4: 2x2 Room Directory Grid (Real Presence Only)
             ----------------------------------------------------------------- */}
          <Section>
            <div className="text-left mb-3">
              <span className="text-xs font-sans uppercase tracking-[0.06em] text-[#8E8E9A] font-semibold">
                CAMPUS ROOMS
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {roomGrid.map((room) => {
                const IconComp = room.icon;
                return (
                  <Link key={room.slug} to={`/rooms/${room.slug}`}>
                    <GlowCard intensity="low" interactive className="p-5 text-left h-full group flex flex-col justify-between gap-4">
                      <Stack gap={8}>
                        <Cluster justify="between" align="center">
                          <Cluster gap={10} align="center">
                            <div className="w-8 h-8 rounded-lg bg-white/5 text-white flex items-center justify-center group-hover:bg-[#E5202F] group-hover:text-white transition-colors">
                              <IconComp className="w-4 h-4" />
                            </div>
                            <Text variant="ui" weight="bold" className="text-white group-hover:text-[#FF5A66] transition-colors font-sans">
                              {room.name}
                            </Text>
                          </Cluster>
                          {room.onlineCount > 0 ? (
                            <span className="text-[11px] font-sans text-[#30D158]" data-meta="true">
                              {room.onlineCount} online
                            </span>
                          ) : null}
                        </Cluster>
                        <Text variant="caption" muted className="leading-relaxed font-sans">
                          {room.description}
                        </Text>
                      </Stack>
                    </GlowCard>
                  </Link>
                );
              })}
            </div>
          </Section>
        </Stack>
      </Page>
    </PageTransition>
  );
}
