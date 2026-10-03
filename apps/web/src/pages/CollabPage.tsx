import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Users,
  Plus,
  LogOut,
  UserPlus,
  Lock,
} from 'lucide-react';
import {
  Button,
  Badge,
  PageTransition,
  Skeleton,
  useToast,
  Avatar,
  SheetModal,
  Tabs,
  Page,
  Stack,
  Cluster,
  Card,
  Text,
  Label,
  Icon,
} from '../components/ui';
import { useActionModals } from '../components/modals/ActionModalProvider';
import { type CollabPostDto } from '@atrifiles/shared';

export function CollabPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const { openCollab } = useActionModals();

  const [statusFilter, setStatusFilter] = useState<'open' | 'all'>('open');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [selectedCollab, setSelectedCollab] = useState<CollabPostDto | null>(null);

  // 1. Fetch Collab Posts (Real Database)
  const { data: collabData, isLoading } = useQuery<{
    ok: boolean;
    posts: CollabPostDto[];
  }>({
    queryKey: ['collab', statusFilter, selectedTag],
    queryFn: async () => {
      const url = new URL('/api/collab', window.location.origin);
      if (statusFilter === 'open') url.searchParams.set('status', 'open');
      if (selectedTag) url.searchParams.set('tag', selectedTag);

      const res = await fetch(url.toString(), { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to load collab posts');
      return res.json();
    },
    refetchInterval: 10_000,
  });

  // 2. Join Mutation
  const joinMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/collab/${id}/join`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to claim spot');
      return data;
    },
    onSuccess: (data) => {
      toast.success('Spot Claimed', 'You have been added to the private collab thread.');
      queryClient.invalidateQueries({ queryKey: ['collab'] });
      queryClient.invalidateQueries({ queryKey: ['rooms'] });
      if (selectedCollab && data.post) {
        setSelectedCollab(data.post);
      }
    },
    onError: (err: Error) => {
      toast.danger('Action Failed', err.message);
    },
  });

  // 3. Leave Mutation
  const leaveMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/collab/${id}/leave`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to leave spot');
      return data;
    },
    onSuccess: (data) => {
      toast.info('Left Collab', 'You released your spot in this project.');
      queryClient.invalidateQueries({ queryKey: ['collab'] });
      queryClient.invalidateQueries({ queryKey: ['rooms'] });
      if (selectedCollab && data.post) {
        setSelectedCollab(data.post);
      }
    },
    onError: (err: Error) => {
      toast.danger('Action Failed', err.message);
    },
  });

  const posts = collabData?.posts || [];

  // Extract all unique tags
  const allTags = Array.from(new Set(posts.flatMap((p) => p.tags || [])));

  return (
    <PageTransition className="w-full text-left">
      <Page maxWidth="960">
        <Stack gap={24}>
          {/* Header */}
          <Cluster justify="between" align="center">
            <Stack gap={4}>
              <Cluster gap={8} align="center">
                <h1 className="type-h1 text-white">Project Collab</h1>
                <Badge variant="neutral" size="sm">
                  PEER TO PEER
                </Badge>
              </Cluster>
              <Text variant="caption" muted>
                Find hackathon teammates, study groups, and open hardware projects.
              </Text>
            </Stack>

            <Button
              variant="primary"
              size="md"
              onClick={openCollab}
              leftIcon={<Icon icon={Plus} size={16} />}
              className="shadow-[0_0_16px_rgba(229,32,47,0.35)]"
            >
              Start Project
            </Button>
          </Cluster>

          {/* Status Filter Tabs */}
          <div className="w-full sm:w-auto">
            <Tabs
              items={[
                { id: 'open', label: 'Open Spots' },
                { id: 'all', label: 'All Projects' },
              ]}
              activeId={statusFilter}
              onChange={(id) => setStatusFilter(id as 'open' | 'all')}
              layoutId="collab-status-tabs"
            />
          </div>

          {/* Tag Filter Chips */}
          {allTags.length > 0 && (
            <Cluster gap={8} align="center">
              <button
                type="button"
                onClick={() => setSelectedTag(null)}
                className={`px-3 py-1 rounded-full text-xs font-mono border transition-all cursor-pointer ${
                  selectedTag === null
                    ? 'bg-[#E5202F]/20 border-[#E5202F] text-white'
                    : 'bg-white/[0.02] border-white/10 text-[#8E8E9A] hover:text-white'
                }`}
              >
                All Skills
              </button>
              {allTags.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setSelectedTag(selectedTag === t ? null : t)}
                  className={`px-3 py-1 rounded-full text-xs font-mono border transition-all cursor-pointer ${
                    selectedTag === t
                      ? 'bg-[#E5202F]/20 border-[#E5202F] text-white'
                      : 'bg-white/[0.02] border-white/10 text-[#8E8E9A] hover:text-white'
                  }`}
                >
                  #{t}
                </button>
              ))}
            </Cluster>
          )}

          {/* Collab Posts Stream */}
          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[1, 2, 3, 4].map((n) => (
                <Card key={n}>
                  <Stack gap={12}>
                    <Skeleton className="h-5 w-1/2 rounded" />
                    <Skeleton className="h-12 w-full rounded" />
                    <Skeleton className="h-6 w-1/3 rounded" />
                  </Stack>
                </Card>
              ))}
            </div>
          ) : posts.length === 0 ? (
            <Card className="text-center py-12">
              <Stack gap={12} align="center">
                <div className="w-12 h-12 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-[#8E8E9A]">
                  <Icon icon={Users} size={24} />
                </div>
                <Text variant="title-sm" weight="semibold" className="text-white">
                  No active collab posts
                </Text>
                <Text variant="caption" muted className="max-w-sm">
                  Start a team for an upcoming hackathon, course project, or campus club.
                </Text>
                <Button variant="secondary" size="sm" onClick={openCollab}>
                  Create First Collab
                </Button>
              </Stack>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {posts.map((post) => {
                const spotsAvailable = post.spotsTotal - post.spotsTaken;
                const isFull = spotsAvailable <= 0;

                return (
                  <Card
                    key={post.id}
                    onClick={() => setSelectedCollab(post)}
                    className="cursor-pointer hover:border-white/20 transition-all duration-150 flex flex-col justify-between"
                  >
                    <Stack gap={12}>
                      <Cluster justify="between" align="center">
                        <Badge variant={isFull ? 'neutral' : 'success'} size="sm">
                          {isFull ? 'FULL' : `${spotsAvailable} SPOTS LEFT`}
                        </Badge>
                        <Text variant="caption" muted className="font-mono">
                          {new Date(post.createdAt).toLocaleDateString(undefined, {
                            month: 'short',
                            day: 'numeric',
                          })}
                        </Text>
                      </Cluster>

                      <Text variant="title-sm" weight="semibold" className="text-white">
                        {post.title}
                      </Text>

                      <Text variant="caption" muted className="line-clamp-2 leading-relaxed">
                        {post.description}
                      </Text>

                      {/* Skill Tags */}
                      {post.tags && post.tags.length > 0 && (
                        <Cluster gap={4} align="center">
                          {post.tags.map((tag) => (
                            <span
                              key={tag}
                              className="px-2 py-0.5 rounded bg-white/[0.04] border border-white/10 text-xs font-mono text-[#8E8E9A]"
                            >
                              #{tag}
                            </span>
                          ))}
                        </Cluster>
                      )}
                    </Stack>

                    <Cluster justify="between" align="center" className="pt-3 border-t border-white/5 mt-3">
                      <Cluster gap={8} align="center">
                        <Avatar name={post.ownerHandle} size="sm" />
                        <Text variant="caption" muted>
                          @{post.ownerHandle}
                        </Text>
                      </Cluster>

                      {post.isMember && (
                        <span className="type-caption text-[#30D158] font-mono font-bold">
                          ✓ MEMBER
                        </span>
                      )}
                    </Cluster>
                  </Card>
                );
              })}
            </div>
          )}

          {/* Collab Detail Sheet Modal */}
          <SheetModal
            isOpen={Boolean(selectedCollab)}
            onClose={() => setSelectedCollab(null)}
            title={selectedCollab?.title || 'Project Details'}
          >
            {selectedCollab && (
              <Stack gap={16} className="text-left">
                <Cluster justify="between" align="center">
                  <Badge variant={selectedCollab.spotsTaken >= selectedCollab.spotsTotal ? 'neutral' : 'success'}>
                    {selectedCollab.spotsTotal - selectedCollab.spotsTaken} Spots Available
                  </Badge>
                  <Text variant="caption" muted className="font-mono">
                    Created by @{selectedCollab.ownerHandle}
                  </Text>
                </Cluster>

                <div>
                  <Label variant="section">PROJECT BRIEF</Label>
                  <Text variant="body" className="text-[#ECECF1] leading-relaxed mt-1">
                    {selectedCollab.description}
                  </Text>
                </div>

                {selectedCollab.tags && selectedCollab.tags.length > 0 && (
                  <div>
                    <Label variant="section">SKILLS NEEDED</Label>
                    <Cluster gap={8} align="center" className="mt-2">
                      {selectedCollab.tags.map((t) => (
                        <span
                          key={t}
                          className="px-2.5 py-1 rounded-md bg-white/[0.05] border border-white/10 text-xs font-mono text-white"
                        >
                          #{t}
                        </span>
                      ))}
                    </Cluster>
                  </div>
                )}

                {/* Team Members List */}
                <div>
                  <Label variant="section">TEAM ROSTER ({selectedCollab.spotsTaken}/{selectedCollab.spotsTotal})</Label>
                  <Stack gap={8} className="mt-2">
                    {selectedCollab.members?.map((m) => (
                      <div
                        key={m.handle}
                        className="p-2.5 rounded-xl border border-white/10 bg-white/[0.02] flex items-center justify-between"
                      >
                        <Cluster gap={8} align="center">
                          <Avatar name={m.handle} size="sm" />
                          <Text variant="ui" weight="semibold" className="text-white">
                            @{m.handle}
                          </Text>
                        </Cluster>
                        <Badge
                          variant={m.handle === selectedCollab.ownerHandle ? 'accent' : 'neutral'}
                          size="sm"
                        >
                          {m.handle === selectedCollab.ownerHandle ? 'lead' : 'member'}
                        </Badge>
                      </div>
                    ))}
                  </Stack>
                </div>

                {/* Private Thread Workspace Banner */}
                {selectedCollab.threadRoomSlug && (
                  <Card className="border-l-2 border-l-[#5E9EFF]">
                    <Cluster justify="between" align="center">
                      <Cluster gap={8} align="center">
                        <Icon icon={Lock} size={16} className="text-[#5E9EFF]" />
                        <div>
                          <Text variant="ui" weight="semibold" className="text-white">
                            Private Team Workspace
                          </Text>
                          <Text variant="caption" muted>
                            Encrypted chat channel for roster members.
                          </Text>
                        </div>
                      </Cluster>
                      {selectedCollab.isMember ? (
                        <Link
                          to={`/r/${selectedCollab.threadRoomSlug}`}
                          className="px-3 py-1.5 rounded-lg bg-[#5E9EFF]/20 border border-[#5E9EFF]/40 text-[#5E9EFF] text-xs font-semibold hover:bg-[#5E9EFF]/30 transition-colors"
                        >
                          Open Chat
                        </Link>
                      ) : (
                        <span className="type-caption text-[#8E8E9A] font-mono">Members Only</span>
                      )}
                    </Cluster>
                  </Card>
                )}

                {/* Claim / Leave Actions */}
                <div className="pt-2 border-t border-white/10">
                  {selectedCollab.isMember ? (
                    <Button
                      variant="danger"
                      size="md"
                      onClick={() => leaveMutation.mutate(selectedCollab.id)}
                      isLoading={leaveMutation.isPending}
                      leftIcon={<Icon icon={LogOut} size={16} />}
                      className="w-full"
                    >
                      Leave Project
                    </Button>
                  ) : (
                    <Button
                      variant="primary"
                      size="md"
                      disabled={selectedCollab.spotsTaken >= selectedCollab.spotsTotal}
                      onClick={() => joinMutation.mutate(selectedCollab.id)}
                      isLoading={joinMutation.isPending}
                      leftIcon={<Icon icon={UserPlus} size={16} />}
                      className="w-full"
                    >
                      {selectedCollab.spotsTaken >= selectedCollab.spotsTotal
                        ? 'Project Roster Full'
                        : 'Claim an Open Spot'}
                    </Button>
                  )}
                </div>
              </Stack>
            )}
          </SheetModal>
        </Stack>
      </Page>
    </PageTransition>
  );
}
