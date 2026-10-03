import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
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
  AvatarEditor,
  PageTransition,
  useToast,
  Page,
  Section,
  Stack,
  Cluster,
  Card,
  Text,
  Label,
  SheetModal,
  ShareSheet,
} from '../components/ui';
import { useAuth } from '../lib/auth';
import {
  type ConfessionDto,
  type CollabPostDto,
  type UserStatsDto,
  type AvatarConfig,
  ATRIUM_BADGES,
} from '@atrifiles/shared';
import { KarmaSparkline } from '../components/stats/KarmaSparkline';
import { ActivityHeatmap } from '../components/stats/ActivityHeatmap';

export function MePage() {
  const toast = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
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

  const [isAvatarEditorOpen, setIsAvatarEditorOpen] = useState(false);
  const [isShareCardOpen, setIsShareCardOpen] = useState(false);

  // Mutation for updating generative avatar
  const updateAvatarMutation = useMutation({
    mutationFn: async (config: AvatarConfig) => {
      const res = await fetch('/api/users/me/avatar', {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ avatarConfig: config }),
      });
      return res.json();
    },
    onSuccess: (data) => {
      if (data.ok) {
        queryClient.invalidateQueries({ queryKey: ['me'] });
        toast.success('Avatar Updated', 'Boring-Avatar profile synced across terminal.');
        setIsAvatarEditorOpen(false);
      }
    },
  });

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
                <div className="relative group cursor-pointer" onClick={() => setIsAvatarEditorOpen(true)}>
                  <Avatar name={displayHandle} size="xl" />
                  <div className="absolute inset-0 rounded-full bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-xs font-mono font-bold text-white border border-[#E5202F]">
                    EDIT
                  </div>
                </div>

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
                <div>
                  <Label variant="section">UNLOCKED OPERATIVE BADGES</Label>
                  <Text variant="caption" muted>
                    Earn badges through network participation, collaborative builds, and streaks.
                  </Text>
                </div>
                <Award className="w-5 h-5 text-[#E5202F]" />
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
          <Section title="My Published Confessions">
            {myConfessions.length === 0 ? (
              <Card elevation={1} className="p-8 text-center">
                <Text variant="body" muted>
                  You haven't submitted any confessions yet.
                </Text>
              </Card>
            ) : (
              <Stack gap={12}>
                {myConfessions.map((c) => (
                  <Card key={c.id} elevation={1} className="p-4">
                    <Stack gap={8}>
                      <Text variant="body" className="text-white">
                        {c.body}
                      </Text>
                      <Cluster justify="between" align="center" className="text-xs font-mono text-[#8E8E9A]">
                        <span>Score: {c.score}</span>
                        <span>{c.commentCount} comments</span>
                      </Cluster>
                    </Stack>
                  </Card>
                ))}
              </Stack>
            )}
          </Section>

          {/* My Collab Projects */}
          <Section title="My Collaborative Projects">
            {myCollabs.length === 0 ? (
              <Card elevation={1} className="p-8 text-center">
                <Text variant="body" muted>
                  No active collaborative builds joined.
                </Text>
              </Card>
            ) : (
              <Stack gap={12}>
                {myCollabs.map((p) => (
                  <Card key={p.id} elevation={1} className="p-4">
                    <Cluster justify="between" align="center">
                      <Stack gap={4}>
                        <Text variant="ui" weight="bold" className="text-white">
                          {p.title}
                        </Text>
                        <Text variant="caption" muted>
                          {p.description}
                        </Text>
                      </Stack>
                      <Badge variant="accent" size="sm">
                        {p.spotsTaken}/{p.spotsTotal} Spots
                      </Badge>
                    </Cluster>
                  </Card>
                ))}
              </Stack>
            )}
          </Section>
        </Stack>

        {/* Avatar Customizer Sheet */}
        <SheetModal
          isOpen={isAvatarEditorOpen}
          onClose={() => setIsAvatarEditorOpen(false)}
          title="Terminal Avatar Customizer"
        >
          <div className="p-4">
            <AvatarEditor
              handle={displayHandle}
              initialConfig={user?.avatarConfig}
              onSave={(cfg) => updateAvatarMutation.mutate(cfg)}
              onCancel={() => setIsAvatarEditorOpen(false)}
            />
          </div>
        </SheetModal>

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
