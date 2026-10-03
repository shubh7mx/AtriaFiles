import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Heart,
  MessageCircle,
  Plus,
  Flame,
  Clock,
  Share2,
  Flag,
  Send,
  CornerDownLeft,
  X,
  Smile,
} from 'lucide-react';
import {
  Button,
  Tabs,
  Badge,
  PageTransition,
  Skeleton,
  useToast,
  SheetModal,
  Avatar,
  Spinner,
  Page,
  Stack,
  Cluster,
  Card,
  Text,
  Label,
  Icon,
} from '../components/ui';
import { useActionModals } from '../components/modals/ActionModalProvider';
import { useAuth } from '../lib/auth';
import {
  type ConfessionDto,
  type ConfessionDetailDto,
  type AllowedEmoji,
  ALLOWED_EMOJIS,
} from '@atrifiles/shared';

const EMOJI_ICONS: Record<AllowedEmoji, string> = {
  heart: '❤️',
  fire: '🔥',
  laugh: '😂',
  eyes: '👀',
  clap: '👏',
  skull: '💀',
};

const EMOJI_TITLES: Record<AllowedEmoji, string> = {
  heart: 'Heart',
  fire: 'Fire',
  laugh: 'Laugh',
  eyes: 'Eyes',
  clap: 'Clap',
  skull: 'Skull',
};

interface MagnifyingPickerProps {
  onSelect: (emoji: AllowedEmoji) => void;
  onClose: () => void;
}

function MagnifyingPicker({ onSelect, onClose }: MagnifyingPickerProps) {
  const [hoveredEmoji, setHoveredEmoji] = useState<AllowedEmoji | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-label="Reaction choices"
      onClick={(e) => e.stopPropagation()}
      className="absolute -top-10 z-40 flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#0D0D12] border border-white/20 shadow-[0_8px_24px_rgba(0,0,0,0.85),0_0_16px_rgba(229,32,47,0.15)] animate-in fade-in zoom-in-95 duration-100"
    >
      {ALLOWED_EMOJIS.map((emoji) => {
        const isHovered = hoveredEmoji === emoji;
        return (
          <button
            key={emoji}
            type="button"
            aria-label={EMOJI_TITLES[emoji]}
            title={EMOJI_TITLES[emoji]}
            onMouseEnter={() => setHoveredEmoji(emoji)}
            onMouseLeave={() => setHoveredEmoji(null)}
            onClick={(e) => {
              e.stopPropagation();
              onSelect(emoji);
            }}
            className={`p-1 text-sm sm:text-base rounded-full transition-all duration-120 hover:bg-white/10 ${
              isHovered ? 'scale-140 -translate-y-0.5' : 'scale-100'
            }`}
          >
            {EMOJI_ICONS[emoji]}
          </button>
        );
      })}
    </div>
  );
}

export function ConfessionsPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const { openConfess, openReportSheet } = useActionModals();
  const { isAuthenticated } = useAuth();

  const [sort, setSort] = useState<'hot' | 'new'>('hot');
  const [selectedConfessionId, setSelectedConfessionId] = useState<string | null>(null);
  const [activePickerId, setActivePickerId] = useState<string | null>(null);

  // Comment composer state inside detail sheet
  const [commentText, setCommentText] = useState('');
  const [replyParentId, setReplyParentId] = useState<string | null>(null);
  const [replyTargetHandle, setReplyTargetHandle] = useState<string | null>(null);

  // 1. Fetch Confessions List
  const { data: confessionsData, isLoading } = useQuery<{
    ok: boolean;
    confessions: ConfessionDto[];
  }>({
    queryKey: ['confessions', sort],
    queryFn: async () => {
      const res = await fetch(`/api/confessions?sort=${sort}&limit=30`, {
        credentials: 'include',
      });
      if (!res.ok) throw new Error('Failed to load confessions');
      return res.json();
    },
    refetchInterval: 15_000,
  });

  // 2. Fetch Selected Confession Details (Threaded comments)
  const { data: detailData, isLoading: isDetailLoading } = useQuery<{
    ok: boolean;
    confession: ConfessionDetailDto;
  }>({
    queryKey: ['confession', selectedConfessionId],
    queryFn: async () => {
      if (!selectedConfessionId) return null;
      const res = await fetch(`/api/confessions/${selectedConfessionId}`, {
        credentials: 'include',
      });
      if (!res.ok) throw new Error('Failed to load thread');
      return res.json();
    },
    enabled: Boolean(selectedConfessionId),
  });

  // 3. Toggle Reaction Mutation
  const reactionMutation = useMutation({
    mutationFn: async ({
      targetType,
      targetId,
      emoji,
    }: {
      targetType: 'confession' | 'comment';
      targetId: string;
      emoji: AllowedEmoji;
    }) => {
      const endpoint =
        targetType === 'confession'
          ? `/api/confessions/${targetId}/react`
          : `/api/confessions/comments/${targetId}/react`;

      const res = await fetch(endpoint, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ emoji }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update reaction');
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['confessions'] });
      if (selectedConfessionId) {
        queryClient.invalidateQueries({ queryKey: ['confession', selectedConfessionId] });
      }
    },
    onError: (err: Error) => {
      toast.danger('Action Failed', err.message);
    },
  });

  // 4. Post Comment Mutation
  const commentMutation = useMutation({
    mutationFn: async ({
      confessionId,
      body,
      parentId,
    }: {
      confessionId: string;
      body: string;
      parentId?: string | null;
    }) => {
      const res = await fetch(`/api/confessions/${confessionId}/comments`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body, parentId: parentId || undefined }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to post comment');
      return data;
    },
    onSuccess: () => {
      setCommentText('');
      setReplyParentId(null);
      setReplyTargetHandle(null);
      toast.success('Reply Published', 'Your anonymous reply is live.');
      if (selectedConfessionId) {
        queryClient.invalidateQueries({ queryKey: ['confession', selectedConfessionId] });
      }
      queryClient.invalidateQueries({ queryKey: ['confessions'] });
    },
    onError: (err: Error) => {
      toast.danger('Reply Failed', err.message);
    },
  });

  const confessions = confessionsData?.confessions || [];
  const selectedConfession = detailData?.confession;

  const handleToggleReaction = (
    targetType: 'confession' | 'comment',
    targetId: string,
    emoji: AllowedEmoji,
  ) => {
    if (!isAuthenticated) {
      toast.warning('Sign In Required', 'Sign in with your student email to react.');
      return;
    }
    reactionMutation.mutate({ targetType, targetId, emoji });
    setActivePickerId(null);
  };

  const handlePostComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedConfessionId || !commentText.trim()) return;

    if (!isAuthenticated) {
      toast.warning('Sign In Required', 'Sign in to join the discussion.');
      return;
    }

    commentMutation.mutate({
      confessionId: selectedConfessionId,
      body: commentText.trim(),
      parentId: replyParentId,
    });
  };

  const handleShare = (confession: ConfessionDto) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(
        `"${confession.body}"\n\nRead on AtriaFiles: ${window.location.origin}/confessions`,
      );
      toast.info('Link Copied', 'Confession text copied to clipboard.');
    }
  };

  return (
    <PageTransition className="w-full text-left">
      <Page maxWidth="960">
        <Stack gap={24}>
          {/* Header */}
          <Cluster justify="between" align="center">
            <Stack gap={4}>
              <Cluster gap={8} align="center">
                <h1 className="type-h1 text-white">Campus Confessions</h1>
                <Badge variant="accent" size="sm">
                  MODERATED
                </Badge>
              </Cluster>
              <Text variant="caption" muted>
                Anonymous student thoughts, crushed dreams, and campus banter.
              </Text>
            </Stack>

            <Button
              variant="primary"
              size="md"
              onClick={openConfess}
              leftIcon={<Icon icon={Plus} size={16} />}
              className="shadow-[0_0_16px_rgba(229,32,47,0.35)]"
            >
              Drop Confession
            </Button>
          </Cluster>

          {/* Sort Filter Tabs */}
          <div className="w-full sm:w-auto">
            <Tabs
              items={[
                { id: 'hot', label: 'Hot on Campus', icon: <Icon icon={Flame} size={16} /> },
                { id: 'new', label: 'Latest Submissions', icon: <Icon icon={Clock} size={16} /> },
              ]}
              activeId={sort}
              onChange={(id) => setSort(id as 'hot' | 'new')}
              layoutId="confessions-sort-tabs"
            />
          </div>

          {/* Confessions Stream */}
          {isLoading ? (
            <Stack gap={16}>
              {[1, 2, 3].map((n) => (
                <Card key={n}>
                  <Stack gap={12}>
                    <Skeleton className="h-4 w-1/4 rounded" />
                    <Skeleton className="h-16 w-full rounded" />
                    <Skeleton className="h-6 w-1/3 rounded" />
                  </Stack>
                </Card>
              ))}
            </Stack>
          ) : confessions.length === 0 ? (
            <Card className="text-center py-12">
              <Stack gap={12} align="center">
                <div className="w-12 h-12 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-[#8E8E9A]">
                  <Icon icon={Heart} size={24} />
                </div>
                <Text variant="title-sm" weight="semibold" className="text-white">
                  No confessions yet
                </Text>
                <Text variant="caption" muted className="max-w-sm">
                  Be the first student to drop an anonymous confession on campus today.
                </Text>
                <Button variant="secondary" size="sm" onClick={openConfess}>
                  Drop First Confession
                </Button>
              </Stack>
            </Card>
          ) : (
            <Stack gap={16}>
              {confessions.map((c) => {
                const isPickerOpen = activePickerId === c.id;
                const totalReactions = Object.values(c.reactions || {}).reduce(
                  (sum, r) => sum + (r?.count || 0),
                  0,
                );

                return (
                  <Card
                    key={c.id}
                    className="hover:border-white/20 transition-all duration-150 relative group"
                  >
                    <Stack gap={12}>
                      <Cluster justify="between" align="center">
                        <Cluster gap={8} align="center">
                          <Badge variant={c.score > 10 ? 'danger' : 'neutral'} size="sm">
                            {c.score > 10 ? 'HOT' : 'STUDENT'}
                          </Badge>
                          <Text variant="caption" muted className="font-mono">
                            #{c.id.slice(0, 6)}
                          </Text>
                        </Cluster>
                        <Text variant="caption" muted className="font-mono">
                          {new Date(c.createdAt).toLocaleDateString(undefined, {
                            month: 'short',
                            day: 'numeric',
                          })}
                        </Text>
                      </Cluster>

                      <div
                        onClick={() => setSelectedConfessionId(c.id)}
                        className="cursor-pointer"
                      >
                        <Text variant="body" className="text-white leading-relaxed">
                          "{c.body}"
                        </Text>
                      </div>

                      {/* Action Bar */}
                      <Cluster justify="between" align="center" className="pt-2 border-t border-white/5">
                        <Cluster gap={8} align="center">
                          {/* React Trigger Button */}
                          <div className="relative">
                            <button
                              type="button"
                              aria-label="Add reaction"
                              onClick={() =>
                                setActivePickerId((prev) => (prev === c.id ? null : c.id))
                              }
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-mono border border-white/10 bg-white/[0.02] hover:bg-white/[0.06] text-[#8E8E9A] hover:text-white transition-colors cursor-pointer"
                            >
                              <Icon icon={Smile} size={16} />
                              <span>{totalReactions > 0 ? totalReactions : 'React'}</span>
                            </button>

                            {isPickerOpen && (
                              <MagnifyingPicker
                                onSelect={(emoji) =>
                                  handleToggleReaction('confession', c.id, emoji)
                                }
                                onClose={() => setActivePickerId(null)}
                              />
                            )}
                          </div>

                          {/* Comment Thread Trigger */}
                          <button
                            type="button"
                            aria-label="View discussion comments"
                            onClick={() => setSelectedConfessionId(c.id)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-mono border border-white/10 bg-white/[0.02] hover:bg-white/[0.06] text-[#8E8E9A] hover:text-white transition-colors cursor-pointer"
                          >
                            <Icon icon={MessageCircle} size={16} />
                            <span>{c.commentCount || 0}</span>
                          </button>
                        </Cluster>

                        <Cluster gap={8} align="center">
                          <button
                            type="button"
                            aria-label="Share confession"
                            onClick={() => handleShare(c)}
                            className="p-1.5 text-[#8E8E9A] hover:text-white rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
                          >
                            <Icon icon={Share2} size={16} />
                          </button>

                          <button
                            type="button"
                            aria-label="Report confession"
                            onClick={() => openReportSheet('confession', c.id)}
                            className="p-1.5 text-[#8E8E9A] hover:text-[#FF5A66] rounded-lg hover:bg-red-950/30 transition-colors cursor-pointer"
                          >
                            <Icon icon={Flag} size={16} />
                          </button>
                        </Cluster>
                      </Cluster>
                    </Stack>
                  </Card>
                );
              })}
            </Stack>
          )}

          {/* -----------------------------------------------------------------
              Thread Detail Sheet Modal
             ----------------------------------------------------------------- */}
          <SheetModal
            isOpen={Boolean(selectedConfessionId)}
            onClose={() => {
              setSelectedConfessionId(null);
              setReplyParentId(null);
              setReplyTargetHandle(null);
            }}
            title="Confession Thread"
          >
            {isDetailLoading || !selectedConfession ? (
              <div className="py-12 flex items-center justify-center">
                <Spinner size="md" />
              </div>
            ) : (
              <Stack gap={16} className="text-left">
                {/* Original Post */}
                <Card className="border-l-2 border-l-[#E5202F]">
                  <Stack gap={8}>
                    <Cluster justify="between" align="center">
                      <Text variant="caption" muted className="font-mono">
                        #{selectedConfession.id.slice(0, 6)}
                      </Text>
                      <Text variant="caption" muted className="font-mono">
                        {new Date(selectedConfession.createdAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </Text>
                    </Cluster>
                    <Text variant="body" className="text-white leading-relaxed">
                      "{selectedConfession.body}"
                    </Text>
                  </Stack>
                </Card>

                {/* Comment Stream */}
                <Stack gap={12}>
                  <Label variant="section">
                    STUDENT RESPONSES ({selectedConfession.comments?.length || 0})
                  </Label>

                  {(!selectedConfession.comments || selectedConfession.comments.length === 0) ? (
                    <div className="p-6 text-center type-caption text-[#8E8E9A]">
                      No responses yet. Join the conversation anonymously below.
                    </div>
                  ) : (
                    <Stack gap={8}>
                      {selectedConfession.comments.map((cm) => (
                        <div
                          key={cm.id}
                          className="p-3 rounded-xl border border-white/10 bg-white/[0.02] flex flex-col gap-2"
                        >
                          <Cluster justify="between" align="center">
                            <Cluster gap={8} align="center">
                              <Avatar name={cm.authorHandle} size="sm" />
                              <Text variant="caption" weight="semibold" className="text-white">
                                @{cm.authorHandle}
                              </Text>
                            </Cluster>
                            <Text variant="caption" muted className="font-mono">
                              {new Date(cm.createdAt).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </Text>
                          </Cluster>

                          <Text variant="ui" className="text-[#ECECF1] leading-relaxed">
                            {cm.body}
                          </Text>

                          <Cluster justify="between" align="center" className="pt-1">
                            <button
                              type="button"
                              onClick={() => {
                                setReplyParentId(cm.id);
                                setReplyTargetHandle(cm.authorHandle);
                              }}
                              className="type-caption text-[#8E8E9A] hover:text-white flex items-center gap-1 cursor-pointer"
                            >
                              <Icon icon={CornerDownLeft} size={16} />
                              <span>Reply</span>
                            </button>

                            <button
                              type="button"
                              aria-label="Report comment"
                              onClick={() => openReportSheet('comment', cm.id)}
                              className="p-1 text-[#8E8E9A] hover:text-[#FF5A66] transition-colors"
                            >
                              <Icon icon={Flag} size={16} />
                            </button>
                          </Cluster>
                        </div>
                      ))}
                    </Stack>
                  )}
                </Stack>

                {/* Reply bar if parent targeted */}
                {replyTargetHandle && (
                  <Cluster justify="between" align="center" className="p-2 rounded-lg bg-white/[0.04] border border-white/10 text-xs">
                    <Cluster gap={8} align="center">
                      <Icon icon={CornerDownLeft} size={16} className="text-[#E5202F]" />
                      <Text variant="caption">Replying to @{replyTargetHandle}</Text>
                    </Cluster>
                    <button
                      type="button"
                      aria-label="Cancel reply"
                      onClick={() => {
                        setReplyParentId(null);
                        setReplyTargetHandle(null);
                      }}
                      className="p-1 text-[#8E8E9A] hover:text-white"
                    >
                      <Icon icon={X} size={16} />
                    </button>
                  </Cluster>
                )}

                {/* Comment Input Form */}
                <form onSubmit={handlePostComment} className="flex gap-2 pt-2 border-t border-white/10">
                  <input
                    type="text"
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    placeholder="Add an anonymous reply..."
                    className="flex-1 px-3 py-2 rounded-xl bg-white/[0.04] border border-white/10 text-sm text-white placeholder-[#8E8E9A] focus:outline-none focus:border-[#E5202F] focus:shadow-[0_0_12px_rgba(229,32,47,0.18)]"
                  />
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    disabled={!commentText.trim()}
                    isLoading={commentMutation.isPending}
                    className="shrink-0"
                  >
                    <Icon icon={Send} size={16} />
                  </Button>
                </form>
              </Stack>
            )}
          </SheetModal>
        </Stack>
      </Page>
    </PageTransition>
  );
}
