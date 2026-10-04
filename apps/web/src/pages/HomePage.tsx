import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  MessageSquare,
  TrendingUp,
  Flame,
  Users,
  ArrowRight,
} from 'lucide-react';
import {
  GlowCard,
  Badge,
  PageTransition,
  AmbientBackground,
  Page,
  Section,
  Stack,
} from '../components/ui';
import { useAuth } from '../lib/auth';
import { type GroupedRoomsResponse, type DailyPromptDto, type ConfessionDto } from '@atrifiles/shared';

export function HomePage() {
  const { user } = useAuth();
  const displayHandle = user?.handle ? `@${user.handle}` : 'Operative';

  // Fetch Live Pulse Metrics
  const { data: pulseData } = useQuery<{
    ok: boolean;
    onlineCount: number;
    confessionsToday: number;
    unreadCount: number;
  }>({
    queryKey: ['me', 'pulse'],
    queryFn: async () => {
      const res = await fetch('/api/me/pulse', { credentials: 'include' });
      return res.json();
    },
    staleTime: 30_000,
  });

  // Fetch Today's Daily Prompt
  const { data: promptData } = useQuery<{
    ok: boolean;
    prompt: DailyPromptDto | null;
  }>({
    queryKey: ['daily-prompt', 'today'],
    queryFn: async () => {
      const res = await fetch('/api/daily-prompt/today', { credentials: 'include' });
      return res.json();
    },
    staleTime: 60_000,
  });

  // Fetch Hot Confession
  const { data: hotConfessionData } = useQuery<{
    ok: boolean;
    confession: ConfessionDto | null;
  }>({
    queryKey: ['confessions', 'hot-single'],
    queryFn: async () => {
      const res = await fetch('/api/confessions/hot-single', { credentials: 'include' });
      if (!res.ok) return { ok: true, confession: null };
      return res.json();
    },
    staleTime: 60_000,
  });

  // Fetch Live Room Metadata directly from server database
  const { data: roomsData } = useQuery<GroupedRoomsResponse>({
    queryKey: ['rooms', 'grouped'],
    queryFn: async () => {
      const res = await fetch('/api/rooms', { credentials: 'include' });
      return res.json();
    },
    staleTime: 60_000,
  });

  const allRoomsList = roomsData ? Object.values(roomsData).flat() : [];
  const findRoom = (slug: string) => allRoomsList.find((r) => r.slug === slug);

  const generalRoom = findRoom('general');
  const brutalRoom = findRoom('brutal');

  const roomGrid = [
    {
      name: generalRoom?.name || 'General Lounge',
      slug: 'general',
      description: generalRoom?.description || 'Casual chat about campus life, classes and everything else.',
      icon: MessageSquare,
      path: '/rooms/general',
      onlineCount: generalRoom?.onlineCount ?? 0,
    },
    {
      name: brutalRoom?.name || 'Brutal Feedback',
      slug: 'brutal',
      description: brutalRoom?.description || 'Honest feedback about courses, facilities and processes. Not about people.',
      icon: TrendingUp,
      path: '/rooms/brutal',
      onlineCount: brutalRoom?.onlineCount ?? 0,
    },
    {
      name: 'Confessions',
      slug: 'confessions',
      description: 'Anonymous confessions, reviewed by moderators before they appear.',
      icon: Flame,
      path: '/confessions',
      onlineCount: 0,
    },
    {
      name: 'Project Collab',
      slug: 'collab',
      description: 'Find teammates for hackathons, study groups and side projects.',
      icon: Users,
      path: '/collab',
      onlineCount: 0,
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
  const activeDailyPrompt = promptData?.prompt;

  return (
    <PageTransition>
      <AmbientBackground intensity="medium" />

      <Page maxWidth="960" className="relative z-10 py-6">
        <Stack gap={28}>
          {/* Header Row: "Hey, <handle>" + Status Line */}
          <header className="flex flex-col gap-1 pb-4 border-b border-white/5 text-left">
            <h1 className="text-xl sm:text-2xl font-bold font-sans text-white tracking-tight truncate max-w-2xl">
              Hey, {displayHandle}
            </h1>
            {statusLine ? (
              <p className="text-xs text-[#8E8E9A] font-sans flex items-center gap-1.5" data-meta="true">
                <span className="w-1.5 h-1.5 rounded-full bg-[#30D158] inline-block animate-pulse shrink-0" />
                <span>{statusLine}</span>
              </p>
            ) : null}
          </header>

          {/* Daily Prompt Banner (Rendered only when active prompt exists) */}
          {activeDailyPrompt && activeDailyPrompt.question && (
            <Section>
              <GlowCard intensity="low" className="p-5 text-left relative overflow-hidden">
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1.5 max-w-xl">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-mono uppercase text-[#E5202F] tracking-wider font-bold">
                        TODAY'S PROMPT
                      </span>
                      <Badge variant="accent" size="sm">LIVE</Badge>
                    </div>
                    <p className="text-sm sm:text-base font-semibold text-white font-sans">
                      "{activeDailyPrompt.question}"
                    </p>
                  </div>
                  <Link
                    to="/rooms/general"
                    className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-white shrink-0 transition-colors"
                  >
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </GlowCard>
            </Section>
          )}

          {/* Jump in (2x2 Grid) */}
          <Section>
            <Stack gap={16}>
              <div className="flex items-center justify-between text-left">
                <div>
                  <span className="text-xs font-mono uppercase tracking-wider text-[#8E8E9A] font-semibold block">
                    EXPLORE CHANNELS
                  </span>
                  <h2 className="text-lg font-bold text-white font-sans">Jump in</h2>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {roomGrid.map((r) => {
                  const Icon = r.icon;
                  return (
                    <Link
                      key={r.slug}
                      to={r.path}
                      className="group p-5 rounded-2xl bg-[#121218]/90 border border-white/10 hover:border-[#E5202F]/40 hover:bg-[#181822] transition-all flex flex-col justify-between gap-4 text-left shadow-lg"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <div className="p-2 rounded-xl bg-white/[0.04] text-white group-hover:text-[#FF5A66] group-hover:scale-105 transition-all">
                            <Icon className="w-5 h-5" />
                          </div>
                          {r.onlineCount > 0 && (
                            <Badge variant="accent" size="sm">
                              {r.onlineCount} online
                            </Badge>
                          )}
                        </div>

                        <h3 className="text-base font-bold text-white font-sans group-hover:text-[#FF5A66] transition-colors">
                          {r.name}
                        </h3>
                        <p className="text-xs text-[#8E8E9A] line-clamp-2 leading-relaxed font-sans">
                          {r.description}
                        </p>
                      </div>

                      <div className="flex items-center gap-1 text-xs font-semibold text-[#8E8E9A] group-hover:text-white transition-colors">
                        <span>Enter room</span>
                        <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                      </div>
                    </Link>
                  );
                })}
              </div>
            </Stack>
          </Section>

          {/* Top Confession Spotlight */}
          {hotConfession && (
            <Section>
              <Stack gap={12}>
                <span className="text-xs font-mono uppercase tracking-wider text-[#8E8E9A] font-semibold text-left">
                  TRENDING CONFESSION
                </span>
                <Link
                  to="/confessions"
                  className="p-5 rounded-2xl bg-white/[0.02] border border-white/10 hover:border-white/20 transition-all text-left block space-y-2.5"
                >
                  <p className="text-xs sm:text-sm text-[#ECECF1] leading-relaxed line-clamp-3 font-sans italic">
                    "{hotConfession.body}"
                  </p>
                  <div className="flex items-center justify-between text-[11px] text-[#8E8E9A] font-mono pt-1">
                    <span>❤️ {hotConfession.reactionCount || hotConfession.score || 0} student reactions</span>
                    <span className="text-[#E5202F] font-sans font-semibold">View Confessions &rarr;</span>
                  </div>
                </Link>
              </Stack>
            </Section>
          )}
        </Stack>
      </Page>
    </PageTransition>
  );
}
