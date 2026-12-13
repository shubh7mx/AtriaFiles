import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  LogOut,
  Flame,
  Lock,
  TrendingUp,
  Settings,
  Award,
  Share2,
} from 'lucide-react';
import {
  Button,
  Badge,
  Avatar,
  PageTransition,
  Page,
  Section,
  Stack,
  Cluster,
  Card,
  Text,
  Label,
  ShareSheet,
} from '../components/ui';
import { useAuth } from '../lib/auth';
import {
  type ConfessionDto,
  type CollabPostDto,
  type UserStatsDto,
  ATRIUM_BADGES,
} from '@atrifiles/shared';
import { KarmaSparkline } from '../components/stats/KarmaSparkline';
import { ActivityHeatmap } from '../components/stats/ActivityHeatmap';

export function MePage() {
  const navigate = useNavigate();
  const { user, isAuthenticated, logout } = useAuth();

  const displayHandle = user?.handle || 'Student';
  const displayRole = user?.role || 'member';

  // 1. Fetch user full stats (karma sparkline, 12-week heatmap, streaks)
  const { data: statsData } = useQuery<{
    ok: boolean;
    stats: UserStatsDto;
  }>({
    queryKey: ['me', 'stats'],
    queryFn: async () => {
      const res = await fetch('/api/me/stats', { credentials: 'include' });
      if (!res.ok) throw new Error('Could not fetch stats');
      return res.json();
    },
    enabled: isAuthenticated,
  });

  const stats = statsData?.stats;

  // 2. Fetch user's submitted confessions
  const { data: myConfessionsData } = useQuery<{
    ok: boolean;
    confessions: ConfessionDto[];
  }>({
    queryKey: ['me', 'confessions'],
    queryFn: async () => {
      const res = await fetch('/api/me/my-confessions', { credentials: 'include' });
      if (!res.ok) return { ok: true, confessions: [] };
      return res.json();
    },
    enabled: isAuthenticated,
  });

  // 3. Fetch user's joined and created collab project threads
  const { data: myCollabsData } = useQuery<{
    ok: boolean;
    posts: CollabPostDto[];
  }>({
    queryKey: ['me', 'collabs'],
    queryFn: async () => {
      const res = await fetch('/api/me/my-collabs', { credentials: 'include' });
      if (!res.ok) return { ok: true, posts: [] };
      return res.json();
    },
    enabled: isAuthenticated,
  });

  const [isShareCardOpen, setIsShareCardOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const myConfessions = myConfessionsData?.confessions || [];
  const myCollabs = myCollabsData?.posts || [];

  return (
    <PageTransition>
      <Page maxWidth="960" className="py-6 sm:py-8">
        <Stack gap={24}>
          {/* Top Hero: Operative Clearance & Identity */}
          <Card elevation={2} className="relative overflow-hidden border-[#E5202F]/30 bg-gradient-to-b from-[#1A1A24]/90 to-[#07070A]/95 p-6 sm:p-8">
            <div className="absolute top-0 right-0 w-96 h-96 bg-[#E5202F]/5 rounded-full blur-3xl pointer-events-none" />

            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 relative z-10">
              <Cluster gap={16} align="center">
                <Avatar name={displayHandle} size="xl" />

                <Stack gap={4}>
                  <Cluster gap={8} align="center">
                    <span className="type-caption font-mono uppercase tracking-wider text-[#E5202F]">
                      CLEARANCE DOSSIER
                    </span>
                    {displayRole !== 'member' && (
                      <Badge variant="accent" size="sm">
                        {displayRole.toUpperCase()}
                      </Badge>
                    )}
                  </Cluster>

                  <h1 className="type-h1 font-mono font-bold text-white tracking-tight">
                    @{displayHandle}
                  </h1>

                  <Cluster gap={12} align="center" className="text-xs font-mono text-[#8E8E9A]">
                    <span>Tier: <strong className="text-white">{stats?.tierName || 'Unlisted'}</strong></span>
                    <span>•</span>
                    <span>Karma: <strong className="text-[#FF3B47]">{stats?.karma ?? 0} pts</strong></span>
                    <span>•</span>
                    <span>Streak: <strong className="text-[#FFD60A]">{stats?.currentStreak ?? 1}d 🔥</strong></span>
                  </Cluster>
                </Stack>
              </Cluster>

              <Cluster gap={12}>
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<Share2 className="w-4 h-4" />}
                  onClick={() => setIsShareCardOpen(true)}
                >
                  Share My Card
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<Settings className="w-4 h-4" />}
                  onClick={() => navigate('/settings')}
                >
                  Settings & Privacy
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  leftIcon={<LogOut className="w-4 h-4" />}
                  onClick={handleLogout}
                >
                  Sign Out
                </Button>
              </Cluster>
            </div>

            {/* Clearance Progress Bar */}
            <div className="mt-8 pt-6 border-t border-white/10 flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-[#8E8E9A]">
                  CURRENT: <strong className="text-white">{stats?.tierName || 'Unlisted'}</strong>
                </span>
                <span className="text-[#8E8E9A]">
                  NEXT: <strong className="text-white">{stats?.nextTierName || 'Top Tier'}</strong> ({stats?.karma || 0}/{stats?.nextTierThreshold || 'Max'})
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-white/5 overflow-hidden border border-white/10">
                <div
                  className="h-full bg-gradient-to-r from-[#A3001A] to-[#E5202F] transition-all duration-500 rounded-full"
                  style={{ width: `${stats?.tierProgress || 0}%` }}
                />
              </div>
            </div>
          </Card>

          {/* Quick Metrics Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <Card elevation={1} className="p-4 flex flex-col gap-1">
              <span className="type-caption text-[#8E8E9A] font-mono">MESSAGES SENT</span>
              <span className="type-h2 font-mono font-bold text-white">{stats?.messagesSent || 0}</span>
            </Card>
            <Card elevation={1} className="p-4 flex flex-col gap-1">
              <span className="type-caption text-[#8E8E9A] font-mono">REACTIONS RECV</span>
              <span className="type-h2 font-mono font-bold text-[#FF3B47]">{stats?.reactionsReceived || 0}</span>
            </Card>
            <Card elevation={1} className="p-4 flex flex-col gap-1">
              <span className="type-caption text-[#8E8E9A] font-mono">DAYS ACTIVE</span>
              <span className="type-h2 font-mono font-bold text-white">{stats?.daysActive || 1}</span>
            </Card>
            <Card elevation={1} className="p-4 flex flex-col gap-1">
              <span className="type-caption text-[#8E8E9A] font-mono">LONGEST STREAK</span>
              <span className="type-h2 font-mono font-bold text-[#FFD60A]">{stats?.longestStreak || 1}d</span>
            </Card>
          </div>

          {/* 30-Day Karma Trend & 12-Week Activity Heatmap */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Sparkline */}
            <Card elevation={1} className="p-5 flex flex-col gap-4">
              <Cluster justify="between" align="center">
                <Label variant="section">30-DAY KARMA PROGRESSION</Label>
                <TrendingUp className="w-4 h-4 text-[#E5202F]" />
              </Cluster>
              <KarmaSparkline data={stats?.karmaHistory30Days || []} height={64} />
            </Card>

            {/* Heatmap */}
            <Card elevation={1} className="p-5 flex flex-col gap-4">
              <Cluster justify="between" align="center">
                <Label variant="section">12-WEEK ACTIVITY HEATMAP</Label>
                <Flame className="w-4 h-4 text-[#FFD60A]" />
              </Cluster>
              <ActivityHeatmap data={stats?.activityHeatmap12Weeks || []} />
            </Card>
          </div>

          {/* Unlocked Badges Dossier */}
          <Card elevation={1} className="p-6">
            <Stack gap={16}>
              <Cluster justify="between" align="center">
                <div className="flex flex-col gap-1.5 min-w-0">
                  <Label variant="section">UNLOCKED OPERATIVE BADGES</Label>
                  <Text variant="caption" muted>
                    Earn badges through network participation, collaborative builds, and streaks.
                  </Text>
                </div>
                <Award className="w-5 h-5 text-[#E5202F] shrink-0" />
              </Cluster>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-2">
                {ATRIUM_BADGES.map((b) => {
                  const isUnlocked =
                    (b.id === 'FIRST_WORDS' && (stats?.messagesSent || 0) > 0) ||
                    (b.id === 'WEEK_STREAK' && (stats?.daysActive || 0) >= 7) ||
                    (b.id === 'FOUNDING_MEMBER') ||
                    (b.id === 'HELPER' && (stats?.projectsJoined || 0) >= 5);

                  return (
                    <div
                      key={b.id}
                      className={`p-3 rounded-xl border flex flex-col gap-1 transition-all ${
                        isUnlocked
                          ? 'bg-[#E5202F]/10 border-[#E5202F]/40 text-white'
                          : 'bg-white/[0.02] border-white/5 text-[#8E8E9A]/40 opacity-50'
                      }`}
                    >
                      <span className="type-caption font-mono font-bold uppercase">{b.name}</span>
                      <span className="text-[10px] line-clamp-2">{b.description}</span>
                    </div>
                  );
                })}
              </div>
            </Stack>
          </Card>

          {/* Private Confession Reactions Card (Strictly Private) */}
          <Card elevation={1} className="p-5 border-[#FFD60A]/30 bg-[#FFD60A]/[0.02]">
            <Cluster justify="between" align="center">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-lg bg-[#FFD60A]/10 text-[#FFD60A]">
                  <Lock className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <Text variant="ui" weight="semibold" className="text-white">
                      Private Confession Reactions
                    </Text>
                    <Badge variant="neutral" size="sm">
                      ONLY YOU CAN SEE THIS
                    </Badge>
                  </div>
                  <Text variant="caption" muted>
                    Confessions never grant public karma or display on public profiles to maintain total anonymity.
                  </Text>
                </div>
              </div>
              <span className="type-h2 font-mono font-bold text-[#FFD60A]">
                {stats?.confessionReactionsReceived || 0}
              </span>
            </Cluster>
          </Card>

          {/* My Confessions Archive */}
          <Section title="My Confessions">
            {myConfessions.length === 0 ? (
              <Card elevation={1} className="p-8 text-center bg-[#121218]/40 border-white/5 space-y-2">
                <Text variant="body" muted>
                  You haven&apos;t submitted any confessions yet.
                </Text>
                <div>
                  <Button variant="secondary" size="sm" onClick={() => navigate('/confessions')}>
                    Submit a Confession
                  </Button>
                </div>
              </Card>
            ) : (
              <Stack gap={12}>
                {myConfessions.map((c) => (
                  <Card key={c.id} elevation={1} className="p-5 bg-[#121218]/80 border-white/10 space-y-3">
                    <div className="flex items-center justify-between text-xs font-mono">
                      <div className="flex items-center gap-2">
                        <span className="text-[#FF5A66] font-bold">#{c.sequentialId}</span>
                        <Badge variant="neutral" size="sm">
                          {c.category}
                        </Badge>
                        {c.forLabel && (
                          <span className="text-[#8E8E9A] font-sans">{c.forLabel}</span>
                        )}
                      </div>
                      <Badge
                        variant={c.status === 'approved' ? 'success' : c.status === 'pending' ? 'neutral' : 'danger'}
                        size="sm"
                      >
                        {c.status.toUpperCase()}
                      </Badge>
                    </div>

                    <p className="text-sm text-white font-sans leading-relaxed">
                      &ldquo;{c.body}&rdquo;
                    </p>

                    <div className="flex items-center justify-between pt-2 border-t border-white/5 text-xs font-mono text-[#8E8E9A]">
                      <div className="flex items-center gap-4">
                        <span className="text-[#30D158] font-bold">▲ {c.score} Score</span>
                        <span>{c.commentCount} comments</span>
                      </div>
                      {c.status === 'approved' && (
                        <button
                          type="button"
                          onClick={() => navigate('/confessions')}
                          className="text-xs text-[#FF5A66] hover:underline font-sans cursor-pointer"
                        >
                          View in Feed →
                        </button>
                      )}
                    </div>
                  </Card>
                ))}
              </Stack>
            )}
          </Section>

          {/* My Collab Projects */}
          <Section title="My Projects &amp; Squads">
            {myCollabs.length === 0 ? (
              <Card elevation={1} className="p-8 text-center bg-[#121218]/40 border-white/5 space-y-2">
                <Text variant="body" muted>
                  No active collaborative project squads joined.
                </Text>
                <div>
                  <Button variant="secondary" size="sm" onClick={() => navigate('/collab')}>
                    Explore Project Collabs
                  </Button>
                </div>
              </Card>
            ) : (
              <Stack gap={12}>
                {myCollabs.map((p) => (
                  <Card key={p.id} elevation={1} className="p-5 bg-[#121218]/80 border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-white font-sans truncate">
                          {p.title}
                        </span>
                        <Badge variant={p.isCreator ? 'accent' : 'neutral'} size="sm">
                          {p.isCreator ? 'HOST' : 'MEMBER'}
                        </Badge>
                      </div>
                      <p className="text-xs text-[#8E8E9A] font-sans line-clamp-2 max-w-xl">
                        {p.description}
                      </p>
                      {p.tags && p.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {p.tags.map((t) => (
                            <span key={t} className="px-2 py-0.5 rounded-md bg-white/5 text-[10px] font-mono text-[#ECECF1]">
                              #{t}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-xs font-mono text-[#8E8E9A]">
                        {p.spotsTaken}/{p.spotsTotal} Squad
                      </span>
                      {p.threadRoomSlug ? (
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => navigate(`/rooms/${p.threadRoomSlug}`)}
                          className="text-xs"
                        >
                          Open Chat
                        </Button>
                      ) : (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => navigate('/collab')}
                          className="text-xs"
                        >
                          View Details
                        </Button>
                      )}
                    </div>
                  </Card>
                ))}
              </Stack>
            )}
          </Section>
        </Stack>

        {/* Share Stat Card Sheet */}
        <ShareSheet
          isOpen={isShareCardOpen}
          onClose={() => setIsShareCardOpen(false)}
          type="stats"
          title="Share Operative Dossier"
        />
      </Page>
    </PageTransition>
  );
}
