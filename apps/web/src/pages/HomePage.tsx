import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Flame,
  ArrowRight,
  Heart,
  MessageCircle,
  HelpCircle,
  Hash,
} from 'lucide-react';
import {
  Badge,
  Skeleton,
  PageTransition,
  Page,
  Section,
  Stack,
  Cluster,
  Text,
  Icon,
  AmbientBackground,
  GlowCard,
  PageHeader,
  Eyebrow,
} from '../components/ui';
import { useAuth } from '../lib/auth';
import {
  type ConfessionDto,
  type GroupedRoomsResponse,
  type DailyPromptDto,
} from '@atrifiles/shared';

function formatRelativeTime(dateString: string): string {
  const ms = Date.now() - new Date(dateString).getTime();
  const mins = Math.floor(ms / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export function HomePage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const displayHandle = user?.handle || 'Student';

  // 1. Fetch Daily Prompt
  const { data: promptData } = useQuery<{
    ok: boolean;
    prompt: DailyPromptDto;
  }>({
    queryKey: ['daily-prompt', 'current'],
    queryFn: async () => {
      const res = await fetch('/api/daily-prompt/current', { credentials: 'include' });
      return res.json();
    },
    refetchInterval: 60_000,
  });

  // 2. Fetch Hot Confession
  const { data: hotConfessionData, isLoading: isHotLoading } = useQuery<{
    ok: boolean;
    confessions: ConfessionDto[];
  }>({
    queryKey: ['confessions', 'hot'],
    queryFn: async () => {
      const res = await fetch('/api/confessions?sort=hot&limit=1', { credentials: 'include' });
      return res.json();
    },
  });

  const hotConfession = hotConfessionData?.confessions?.[0];

  // Upvote mutation
  const upvoteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/confessions/${id}/react`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ emoji: '🔥' }),
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['confessions'] });
    },
  });

  // 3. Fetch Live Rooms
  const { data: roomsData, isLoading: isRoomsLoading } = useQuery<GroupedRoomsResponse>({
    queryKey: ['rooms', 'grouped'],
    queryFn: async () => {
      const res = await fetch('/api/rooms', { credentials: 'include' });
      return res.json();
    },
  });

  const activeRooms = roomsData ? Object.values(roomsData).flat() : [];

  return (
    <PageTransition>
      <AmbientBackground intensity="medium" />

      <Page maxWidth="960" className="relative z-10">
        <Stack gap={32}>
          {/* -----------------------------------------------------------------
              HEADER: Greeting + Handle
             ----------------------------------------------------------------- */}
          <PageHeader
            eyebrow="CAMPUS NETWORK"
            title={`Welcome, @${displayHandle}`}
            description="Your private enclave for real campus discourse, confessions, and collaboration."
            actions={
              <Badge variant="accent" dot size="sm">
                CAMPUS LIVE
              </Badge>
            }
          />

          {/* -----------------------------------------------------------------
              BLOCK 1: Today's Campus Question (Slim Strip)
             ----------------------------------------------------------------- */}
          {promptData?.prompt && (
            <GlowCard intensity="medium" interactive className="p-4 border-l-2 border-l-[#E5202F]">
              <Cluster justify="between" align="center" className="w-full">
                <Cluster gap={8} align="center">
                  <Icon icon={HelpCircle} size={16} className="text-[#FF5A66]" />
                  <Eyebrow>TODAY'S PROMPT</Eyebrow>
                  <Text variant="ui" weight="medium" className="text-white">
                    "{promptData.prompt.question}"
                  </Text>
                </Cluster>
                <Link
                  to="/confessions"
                  className="type-caption text-[#FF5A66] hover:text-white flex items-center gap-1 font-sans shrink-0 transition-colors"
                >
                  <span>Answer in Confessions</span>
                  <Icon icon={ArrowRight} size={14} />
                </Link>
              </Cluster>
            </GlowCard>
          )}

          {/* -----------------------------------------------------------------
              BLOCK 2: Hot Confession
             ----------------------------------------------------------------- */}
          <Section>
            <Stack gap={12}>
              <Cluster justify="between" align="center">
                <Cluster gap={8} align="center">
                  <Icon icon={Flame} size={16} className="text-[#E5202F]" />
                  <h2 className="type-title font-sans font-bold text-white">Hot in Confessions</h2>
                </Cluster>
                <Link
                  to="/confessions"
                  className="type-caption text-[#8E8E9A] hover:text-white flex items-center gap-1 transition-colors"
                >
                  <span>View all</span>
                  <Icon icon={ArrowRight} size={14} />
                </Link>
              </Cluster>

              {isHotLoading ? (
                <GlowCard intensity="low" className="p-5">
                  <Stack gap={12}>
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-4 w-1/2" />
                  </Stack>
                </GlowCard>
              ) : hotConfession ? (
                <GlowCard intensity="medium" interactive className="p-5">
                  <Stack gap={16}>
                    <Text variant="body" className="text-white text-base leading-relaxed">
                      "{hotConfession.body}"
                    </Text>

                    <Cluster justify="between" align="center" className="pt-2 border-t border-white/5">
                      <Cluster gap={8} align="center">
                        <span className="type-caption text-[#8E8E9A]">
                          #{hotConfession.id.slice(0, 6)}
                        </span>
                        <span className="text-[#4E4E5A]">•</span>
                        <span className="type-caption text-[#8E8E9A]">
                          {formatRelativeTime(hotConfession.createdAt)}
                        </span>
                      </Cluster>

                      <Cluster gap={16} align="center">
                        <button
                          type="button"
                          onClick={() => upvoteMutation.mutate(hotConfession.id)}
                          className="flex items-center gap-1.5 text-xs text-[#8E8E9A] hover:text-[#FF5A66] transition-colors cursor-pointer"
                        >
                          <Icon icon={Heart} size={14} />
                          <span>{hotConfession.reactionCount || 0}</span>
                        </button>
                        <Link
                          to={`/confessions`}
                          className="flex items-center gap-1.5 text-xs text-[#8E8E9A] hover:text-white transition-colors"
                        >
                          <Icon icon={MessageCircle} size={14} />
                          <span>{hotConfession.commentCount || 0}</span>
                        </Link>
                      </Cluster>
                    </Cluster>
                  </Stack>
                </GlowCard>
              ) : (
                <GlowCard intensity="low" className="p-5 text-center text-xs text-[#8E8E9A]">
                  No confessions yet today. Be the first to post.
                </GlowCard>
              )}
            </Stack>
          </Section>

          {/* -----------------------------------------------------------------
              BLOCK 3: Active Rooms Grid
             ----------------------------------------------------------------- */}
          <Section>
            <Stack gap={16}>
              <Cluster justify="between" align="center">
                <Cluster gap={8} align="center">
                  <Icon icon={Hash} size={16} className="text-[#E5202F]" />
                  <h2 className="type-title font-sans font-bold text-white">Active Rooms</h2>
                </Cluster>
                <Link
                  to="/rooms"
                  className="type-caption text-[#8E8E9A] hover:text-white flex items-center gap-1 transition-colors"
                >
                  <span>Browse all rooms</span>
                  <Icon icon={ArrowRight} size={14} />
                </Link>
              </Cluster>

              {isRoomsLoading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {[1, 2, 3, 4].map((i) => (
                    <GlowCard key={i} intensity="low" className="p-4">
                      <Stack gap={8}>
                        <Skeleton className="h-5 w-28" />
                        <Skeleton className="h-3 w-44" />
                      </Stack>
                    </GlowCard>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {activeRooms.slice(0, 4).map((room: any) => {
                    const onlineCount = room.onlineCount || room.memberCount || 0;
                    return (
                      <Link key={room.id} to={`/rooms/${room.name}`}>
                        <GlowCard intensity="medium" interactive className="p-4 h-full group">
                          <Stack gap={8}>
                            <Cluster justify="between" align="center">
                              <Text variant="ui" weight="bold" className="text-white group-hover:text-[#FF5A66] transition-colors font-sans">
                                #{room.name}
                              </Text>
                              {onlineCount > 0 && (
                                <Badge variant="neutral" size="sm">
                                  {onlineCount} active
                                </Badge>
                              )}
                            </Cluster>
                            <Text variant="caption" muted className="line-clamp-2">
                              {room.description || 'Open student discussion channel.'}
                            </Text>
                          </Stack>
                        </GlowCard>
                      </Link>
                    );
                  })}
                </div>
              )}
            </Stack>
          </Section>
        </Stack>
      </Page>
    </PageTransition>
  );
}
