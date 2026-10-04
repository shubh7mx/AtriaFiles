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
import {
  type GroupedRoomsResponse,
  type ConfessionDto,
} from '@atrifiles/shared';

export function HomePage() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const { user } = useAuth();
  const displayHandle = user?.handle ? `${user.handle}` : 'Operative';

  // Fetch Live Pulse Metrics (Excluding is_test data)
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

  // Fetch Top Hot Approved Confession meeting engagement threshold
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
      description: generalRoom?.description || 'Campus talk and open banter',
      path: '/rooms/general',
      onlineCount: generalRoom?.onlineCount || 0,
      icon: MessageSquare,
    },
    {
      name: brutalRoom?.name || 'Brutal Feedback',
      slug: 'brutal',
      description: brutalRoom?.description || 'Honest feedback about courses, facilities and processes. Not about people.',
      path: '/rooms/brutal',
      onlineCount: brutalRoom?.onlineCount || 0,
      icon: Flame,
    },
    {
      name: 'Freshers Hub',
      slug: 'freshers',
      description: 'First year survival guide and campus questions',
      path: '/rooms/freshers',
      onlineCount: findRoom('freshers')?.onlineCount || 0,
      icon: Users,
    },
    {
      name: 'Placements & Internships',
      slug: 'placements',
      description: 'Prep, referral drops and interview stories',
      path: '/rooms/placements',
      onlineCount: findRoom('placements')?.onlineCount || 0,
      icon: TrendingUp,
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

  return (
    <PageTransition>
      <AmbientBackground intensity="medium" />

      <Page maxWidth="960" className="relative z-10 py-6">
        <Stack gap={28}>
          {/* Header Row: "Hey, <handle>" + Clean Status Line (No green dot, hidden at zero) */}
          <header className="flex flex-col gap-1 pb-4 border-b border-white/5 text-left">
            <h1 className="text-xl sm:text-2xl font-bold font-sans text-white tracking-tight truncate max-w-2xl">
              Hey, {displayHandle}
            </h1>
            {statusLine ? (
              <p className="text-xs text-[#8E8E9A] font-sans" data-meta="true">
                {statusLine}
              </p>
            ) : null}
          </header>

          {/* Hero Spotlight: Dynamic HOT RIGHT NOW Card with Living Fiery Aura */}
          <Section>
            <HotConfessionCard
              confession={hotData?.confession}
              isLoading={isLoadingHot}
              onVote={handleVote}
            />
          </Section>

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
        </Stack>
      </Page>
    </PageTransition>
  );
}
