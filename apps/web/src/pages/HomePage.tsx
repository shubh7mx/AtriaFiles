import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  MessageSquare,
  TrendingUp,
  Flame,
  Users,
  ArrowRight,
} from 'lucide-react';
import {
  Badge,
  PageTransition,
  AmbientBackground,
  Page,
  Section,
  Stack,
  useToast,
} from '../components/ui';
import { HotConfessionCard } from '../components/home/HotConfessionCard';
import { useAuth } from '../lib/auth';
import { useActionModals } from '../components/modals/ActionModalProvider';
import {
  type GroupedRoomsResponse,
  type ConfessionDto,
  type CollabPostDto,
} from '@atrifiles/shared';

function formatTimeAgo(iso: string): string {
  try {
    const diffMs = Date.now() - new Date(iso).getTime();
    const mins = Math.floor(diffMs / 60_000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    return `${days}d ago`;
  } catch {
    return 'Recently';
  }
}

export function HomePage() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const { user } = useAuth();
  const { openConfess } = useActionModals();
  const displayHandle = user?.handle ? `${user.handle}` : 'Operative';

  // 1. Fetch Live Pulse Metrics
  const { data: pulseData } = useQuery<{
    ok: boolean;
    onlineCount: number;
    confessionsToday: number;
    unreadCount: number;
  }>({
    queryKey: ['me', 'pulse'],
    queryFn: async () => {
      const res = await fetch('/api/me/pulse', { credentials: 'include' });
      if (!res.ok) return { ok: true, onlineCount: 1, confessionsToday: 0, unreadCount: 0 };
      return res.json();
    },
    staleTime: 30_000,
  });

  // 2. Fetch Top Hot Approved Confession meeting engagement threshold
  const { data: hotData, isLoading: isLoadingHot } = useQuery<{
    ok: boolean;
    confession: ConfessionDto | null;
  }>({
    queryKey: ['home', 'hot'],
    queryFn: async () => {
      const res = await fetch('/api/home/hot', { credentials: 'include' });
      if (!res.ok) return { ok: true, confession: null };
      return res.json();
    },
    staleTime: 60_000,
    refetchOnWindowFocus: true,
    refetchInterval: 60_000,
  });

  // 3. Fetch Recent Confessions for Activity Pulse
  const { data: recentConfessionsData } = useQuery<{
    ok: boolean;
    confessions: ConfessionDto[];
  }>({
    queryKey: ['confessions', 'recent-pulse'],
    queryFn: async () => {
      const res = await fetch('/api/confessions?sort=new&limit=2', { credentials: 'include' });
      if (!res.ok) return { ok: true, confessions: [] };
      return res.json();
    },
    staleTime: 60_000,
  });

  // 4. Fetch Recent Collab Squads for Activity Pulse
  const { data: recentCollabData } = useQuery<{
    ok: boolean;
    posts: CollabPostDto[];
  }>({
    queryKey: ['collab', 'recent-pulse'],
    queryFn: async () => {
      const res = await fetch('/api/collab/posts', { credentials: 'include' });
      if (!res.ok) return { ok: true, posts: [] };
      return res.json();
    },
    staleTime: 60_000,
  });

  // Confession Vote Handler with snapshot rollback
  const handleVote = async (confession: ConfessionDto, desiredDirection: 1 | -1) => {
    const currentVote = confession.userVote;
    const currentScore = confession.score;
    const newVote = currentVote === desiredDirection ? 0 : desiredDirection;
    const delta = newVote - currentVote;

    queryClient.setQueryData(['home', 'hot'], (old: any) => {
      if (!old?.confession) return old;
      return {
        ...old,
        confession: {
          ...old.confession,
          userVote: newVote,
          score: old.confession.score + delta,
          upvotes: old.confession.upvotes + (newVote === 1 ? 1 : currentVote === 1 ? -1 : 0),
          downvotes: old.confession.downvotes + (newVote === -1 ? 1 : currentVote === -1 ? -1 : 0),
        },
      };
    });

    try {
      const res = await fetch(`/api/confessions/${confession.id}/vote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ vote: newVote }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || 'Vote failed');

      if (data.ok) {
        queryClient.setQueryData(['home', 'hot'], (old: any) => {
          if (!old?.confession) return old;
          return {
            ...old,
            confession: {
              ...old.confession,
              score: data.score,
              upvotes: data.upvotes,
              downvotes: data.downvotes,
              userVote: data.userVote,
            },
          };
        });
        queryClient.invalidateQueries({ queryKey: ['confessions'] });
      }
    } catch (err: any) {
      queryClient.setQueryData(['home', 'hot'], (old: any) => {
        if (!old?.confession) return old;
        return {
          ...old,
          confession: {
            ...old.confession,
            userVote: currentVote,
            score: currentScore,
          },
        };
      });
      toast.show({ title: 'Vote not recorded', description: err.message, type: 'danger' });
    }
  };

  // 5. Fetch Live Room Metadata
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
      description: generalRoom?.description || 'Campus talk, open banter, and student questions.',
      path: '/rooms/general',
      onlineCount: generalRoom?.onlineCount || 0,
      icon: MessageSquare,
      isBoard: false,
    },
    {
      name: brutalRoom?.name || 'Brutal Feedback',
      slug: 'brutal',
      description: brutalRoom?.description || 'Honest feedback about courses, facilities and processes.',
      path: '/rooms/brutal',
      onlineCount: brutalRoom?.onlineCount || 0,
      icon: Flame,
      isBoard: true,
    },
    {
      name: 'Freshers Hub',
      slug: 'freshers',
      description: 'First-year survival guide, syllabus guidance, and campus life.',
      path: '/rooms/freshers',
      onlineCount: findRoom('freshers')?.onlineCount || 0,
      icon: Users,
      isBoard: false,
    },
    {
      name: 'Placements & Internships',
      slug: 'placements',
      description: 'Interview stories, referral drops, and placement prep.',
      path: '/rooms/placements',
      onlineCount: findRoom('placements')?.onlineCount || 0,
      icon: TrendingUp,
      isBoard: false,
    },
  ];

  const onlineCount = pulseData?.onlineCount ?? 1;
  const confessionsToday = pulseData?.confessionsToday ?? 0;
  const statusSegments: string[] = [];
  if (onlineCount > 0) {
    statusSegments.push(`${onlineCount} ${onlineCount === 1 ? 'student' : 'students'} online`);
  }
  if (confessionsToday > 0) {
    statusSegments.push(`${confessionsToday} new ${confessionsToday === 1 ? 'confession' : 'confessions'} today`);
  }
  const statusLine = statusSegments.join(' · ');

  const recentConfessions = recentConfessionsData?.confessions || [];
  const recentCollabPosts = (recentCollabData?.posts || []).slice(0, 2);

  return (
    <PageTransition>
      <AmbientBackground intensity="medium" />

      <Page maxWidth="960" className="relative z-10 py-6 max-w-[1140px] mx-auto">
        <Stack gap={24}>
          {/* 1. Header Row: "Hey, <handle>" + Clean Status Line */}
          <header className="flex flex-col gap-1 pb-4 border-b border-white/5 text-left">
            <h1 className="text-xl sm:text-2xl md:text-3xl font-bold font-sans text-white tracking-tight truncate max-w-2xl">
              Hey, {displayHandle}
            </h1>
            {statusLine ? (
              <p className="text-xs sm:text-sm text-[#8E8E9A] font-sans flex items-center gap-1.5" data-meta="true">
                <span className="w-1.5 h-1.5 rounded-full bg-[#30D158] inline-block animate-pulse shrink-0" />
                <span>{statusLine}</span>
              </p>
            ) : null}
          </header>

          {/* 2. Hero Spotlight: Dynamic HOT RIGHT NOW Card with Living Fiery Aura */}
          <Section>
            <HotConfessionCard
              confession={hotData?.confession}
              isLoading={isLoadingHot}
              onVote={handleVote}
            />
          </Section>

          {/* 3. Quick Actions Grid */}
          <Section>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* Action 1: Confess */}
              <button
                type="button"
                onClick={openConfess}
                className="group p-4 rounded-2xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/10 hover:border-[#FF3B47]/40 transition-all text-left flex items-center justify-between cursor-pointer backdrop-blur-xl shadow-sm"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="p-2 rounded-xl bg-[#FF3B47]/15 text-[#FF5A66] border border-[#FF3B47]/30 group-hover:scale-105 transition-transform shrink-0">
                    <Flame className="w-4 h-4" />
                  </div>
                  <div className="truncate">
                    <span className="text-xs font-bold text-white block group-hover:text-[#FF5A66] transition-colors">
                      Confess
                    </span>
                    <span className="text-[11px] text-[#8E8E9A] truncate block">
                      Post anonymously
                    </span>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-[#8E8E9A] group-hover:text-white group-hover:translate-x-0.5 transition-all shrink-0 ml-2" />
              </button>

              {/* Action 2: Rooms */}
              <Link
                to="/rooms"
                className="group p-4 rounded-2xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/10 hover:border-white/20 transition-all text-left flex items-center justify-between cursor-pointer backdrop-blur-xl shadow-sm"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="p-2 rounded-xl bg-white/[0.05] text-white border border-white/10 group-hover:scale-105 transition-transform shrink-0">
                    <MessageSquare className="w-4 h-4" />
                  </div>
                  <div className="truncate">
                    <span className="text-xs font-bold text-white block group-hover:text-[#FF5A66] transition-colors">
                      Browse Rooms
                    </span>
                    <span className="text-[11px] text-[#8E8E9A] truncate block">
                      Join campus discussions
                    </span>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-[#8E8E9A] group-hover:text-white group-hover:translate-x-0.5 transition-all shrink-0 ml-2" />
              </Link>

              {/* Action 3: Collab */}
              <Link
                to="/collab"
                className="group p-4 rounded-2xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/10 hover:border-white/20 transition-all text-left flex items-center justify-between cursor-pointer backdrop-blur-xl shadow-sm"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="p-2 rounded-xl bg-white/[0.05] text-white border border-white/10 group-hover:scale-105 transition-transform shrink-0">
                    <Users className="w-4 h-4" />
                  </div>
                  <div className="truncate">
                    <span className="text-xs font-bold text-white block group-hover:text-[#FF5A66] transition-colors">
                      Project Collab
                    </span>
                    <span className="text-[11px] text-[#8E8E9A] truncate block">
                      Find squad & teammates
                    </span>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-[#8E8E9A] group-hover:text-white group-hover:translate-x-0.5 transition-all shrink-0 ml-2" />
              </Link>
            </div>
          </Section>

          {/* 4. Explore Channels / Jump In (2x2 Grid) */}
          <Section>
            <Stack gap={14}>
              <div className="flex items-center justify-between text-left">
                <div>
                  <span className="text-xs font-mono uppercase tracking-wider text-[#8E8E9A] font-semibold block">
                    EXPLORE CHANNELS
                  </span>
                  <h2 className="text-lg font-bold text-white font-sans">Jump in</h2>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {roomGrid.map((r) => {
                  const Icon = r.icon;
                  return (
                    <Link
                      key={r.slug}
                      to={r.path}
                      className="group p-4.5 rounded-2xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/10 hover:border-[#FF3B47]/40 transition-all flex flex-col justify-between gap-3.5 text-left shadow-lg backdrop-blur-xl"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <div className="p-2 rounded-xl bg-white/[0.04] text-white group-hover:text-[#FF5A66] transition-colors">
                            <Icon className="w-4.5 h-4.5" />
                          </div>
                          <div className="flex items-center gap-1.5">
                            {r.isBoard && (
                              <Badge variant="neutral" size="sm" className="font-sans font-normal text-[11px] normal-case">
                                Board
                              </Badge>
                            )}
                            {r.onlineCount > 0 && (
                              <Badge variant="accent" size="sm">
                                {r.onlineCount} online
                              </Badge>
                            )}
                          </div>
                        </div>

                        <h3 className="text-base font-bold text-white font-sans group-hover:text-[#FF5A66] transition-colors">
                          {r.name}
                        </h3>
                        <p className="text-xs text-[#8E8E9A] line-clamp-2 leading-relaxed font-sans">
                          {r.description}
                        </p>
                      </div>

                      <div className="flex items-center gap-1 text-xs font-semibold text-[#8E8E9A] group-hover:text-white transition-colors pt-2 border-t border-white/5">
                        <span>{r.isBoard ? 'View board' : 'Enter room'}</span>
                        <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                      </div>
                    </Link>
                  );
                })}
              </div>
            </Stack>
          </Section>

          {/* 5. Live Campus Activity Pulse */}
          {(recentConfessions.length > 0 || recentCollabPosts.length > 0) && (
            <Section>
              <Stack gap={12}>
                <div className="text-left">
                  <span className="text-xs font-mono uppercase tracking-wider text-[#8E8E9A] font-semibold block">
                    CAMPUS PULSE
                  </span>
                  <h2 className="text-lg font-bold text-white font-sans">Recent activity</h2>
                </div>

                <div className="p-4 rounded-2xl bg-white/[0.025] border border-white/10 divide-y divide-white/5 text-left backdrop-blur-xl">
                  {recentConfessions.slice(0, 2).map((c) => (
                    <Link
                      key={c.id}
                      to="/confessions"
                      className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-3 group block"
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <Flame className="w-4 h-4 text-[#FF5A66] shrink-0 mt-0.5" />
                        <div className="truncate">
                          <p className="text-xs text-white font-medium truncate group-hover:text-[#FF5A66] transition-colors">
                            "{c.body}"
                          </p>
                          <span className="text-[10px] font-mono text-[#8E8E9A]">
                            Confession #{c.sequentialId} · {c.category} · {formatTimeAgo(c.createdAt)}
                          </span>
                        </div>
                      </div>
                      <span className="text-[11px] font-mono text-white/60 shrink-0">
                        {c.commentCount} {c.commentCount === 1 ? 'reply' : 'replies'}
                      </span>
                    </Link>
                  ))}

                  {recentCollabPosts.map((p) => (
                    <Link
                      key={p.id}
                      to="/collab"
                      className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-3 group block"
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <Users className="w-4 h-4 text-[#30D158] shrink-0 mt-0.5" />
                        <div className="truncate">
                          <p className="text-xs text-white font-medium truncate group-hover:text-[#30D158] transition-colors">
                            {p.title}
                          </p>
                          <span className="text-[10px] font-mono text-[#8E8E9A]">
                            Project squad · {p.category} · {p.spotsTotal - p.spotsTaken} spots left
                          </span>
                        </div>
                      </div>
                      <span className="text-[11px] font-mono text-[#30D158] shrink-0">
                        Open squad
                      </span>
                    </Link>
                  ))}
                </div>
              </Stack>
            </Section>
          )}
        </Stack>
      </Page>
    </PageTransition>
  );
}
