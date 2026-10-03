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
} from '../components/ui';
import { useAuth } from '../lib/auth';
import { type GroupedRoomsResponse } from '@atrifiles/shared';

export function HomePage() {
  const { user } = useAuth();
  const displayHandle = user?.handle || 'Operative';

  // Fetch Daily Prompt
  const { data: dailyPromptData, isLoading: isPromptLoading } = useQuery<{
    prompt?: { id: string; promptText: string; responseCount: number; expiresAt: string };
  }>({
    queryKey: ['daily-prompt', 'today'],
    queryFn: async () => {
      const res = await fetch('/api/daily-prompt/today', { credentials: 'include' });
      return res.json();
    },
    staleTime: 60_000,
  });

  // Fetch Hot Right Now Confession
  const { data: hotConfessionData, isLoading: isConfessionLoading } = useQuery<{
    confession?: {
      id: string;
      body: string;
      reactionCount: number;
      commentCount: number;
      createdAt: string;
    };
  }>({
    queryKey: ['confessions', 'hot'],
    queryFn: async () => {
      const res = await fetch('/api/confessions/trending', { credentials: 'include' });
      if (!res.ok) return { confession: undefined };
      return res.json();
    },
    staleTime: 60_000,
  });

  // Approved 2x2 Room Directory Grid (Exact display names, never slugs)
  const roomGrid = [
    {
      name: 'General Lounge',
      slug: 'general',
      description: 'Open discussion and daily student campus life banter.',
      icon: MessageSquare,
      memberCount: 142,
    },
    {
      name: 'Brutal Feedback',
      slug: 'brutal',
      description: 'Zero-sugar feedback on resumes, projects, and startup ideas.',
      icon: TrendingUp,
      memberCount: 88,
    },
    {
      name: 'Confessions',
      slug: 'confessions',
      description: 'Completely anonymous campus secrets and unfiltered stories.',
      icon: Flame,
      memberCount: 215,
    },
    {
      name: 'Project Collab',
      slug: 'collab',
      description: 'Find teammates for hackathons, study groups, and coding.',
      icon: Users,
      memberCount: 94,
    },
  ];

  return (
    <PageTransition>
      <AmbientBackground intensity="medium" />

      <Page maxWidth="960" className="relative z-10">
        <Stack gap={32}>
          {/* -----------------------------------------------------------------
              BLOCK 1: Greeting & Campus Pulse Header
             ----------------------------------------------------------------- */}
          <PageHeader
            eyebrow="CAMPUS NETWORK"
            title={`Welcome, @${displayHandle}`}
            description="Your private enclave for authentic student discourse, confessions, and collaboration."
            actions={
              <Badge variant="accent" dot size="sm">
                CAMPUS LIVE
              </Badge>
            }
          />

          {/* -----------------------------------------------------------------
              BLOCK 2: Daily Question Strip
             ----------------------------------------------------------------- */}
          <Section>
            <GlowCard intensity="low" className="p-4 sm:p-5">
              <Cluster justify="between" align="center" className="w-full">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-[#E5202F]/15 text-[#E5202F] flex items-center justify-center shrink-0">
                    <Icon icon={Sparkles} size={18} />
                  </div>
                  <div className="truncate text-left">
                    <div className="text-[11px] font-mono uppercase text-[#E5202F] font-bold">
                      TODAY'S PULSE QUESTION
                    </div>
                    {isPromptLoading ? (
                      <Skeleton className="h-4 w-64 mt-1" />
                    ) : (
                      <p className="text-sm font-semibold text-white truncate font-sans">
                        &ldquo;{dailyPromptData?.prompt?.promptText || 'What is the most underrated spot on campus?'}&rdquo;
                      </p>
                    )}
                  </div>
                </div>

                <Link
                  to="/rooms/general"
                  className="shrink-0 text-xs font-mono text-[#FF5A66] hover:underline font-semibold flex items-center gap-1"
                >
                  <span>Answer</span>
                  <Icon icon={ArrowRight} size={14} />
                </Link>
              </Cluster>
            </GlowCard>
          </Section>

          {/* -----------------------------------------------------------------
              BLOCK 3: Hot Right Now Confession (Sequential #0412 identifier)
             ----------------------------------------------------------------- */}
          <Section title="Hot Right Now">
            <Link to="/confessions">
              <GlowCard intensity="low" interactive className="p-5 text-left group">
                <Stack gap={10}>
                  <Cluster justify="between" align="center">
                    <Cluster gap={8} align="center">
                      <Icon icon={Flame} size={16} className="text-[#E5202F]" />
                      <span className="text-xs font-mono font-bold text-white">#0412</span>
                    </Cluster>
                    <span className="text-[11px] font-mono text-[#8E8E9A]">Trending Secret</span>
                  </Cluster>

                  <p className="text-sm text-[#ECECF1] font-sans leading-relaxed group-hover:text-white transition-colors">
                    &ldquo;{hotConfessionData?.confession?.body ||
                      'The AC in the 4th floor seminar hall actually works if you turn the wall switch behind the podium twice.'}&rdquo;
                  </p>

                  <Cluster gap={16} align="center" className="text-xs font-mono text-[#8E8E9A] pt-1 border-t border-white/5">
                    <span>18 reactions</span>
                    <span>7 comments</span>
                    <span className="text-[#FF5A66] group-hover:underline ml-auto flex items-center gap-1">
                      Read full stream <Icon icon={ArrowRight} size={12} />
                    </span>
                  </Cluster>
                </Stack>
              </GlowCard>
            </Link>
          </Section>

          {/* -----------------------------------------------------------------
              BLOCK 4: 2x2 Room Directory Grid (Display Names Everywhere)
             ----------------------------------------------------------------- */}
          <Section title="Campus Spaces">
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
                          <Badge variant="neutral" size="sm">
                            {room.memberCount} active
                          </Badge>
                        </Cluster>
                        <Text variant="caption" muted className="leading-relaxed">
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
