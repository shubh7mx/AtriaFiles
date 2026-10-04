import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import {
  Flame,
  Plus,
  ArrowBigUp,
  ArrowBigDown,
  MessageSquare,
  Share2,
  TrendingUp,
  Clock,
  CornerDownRight,
  MoreVertical,
  Flag,
  ChevronDown,
  ChevronRight,
  Trash2,
  Edit3,
} from 'lucide-react';
import {
  Button,
  Badge,
  Avatar,
  PageTransition,
  Page,
  Section,
  Stack,
  PageHeader,
  useToast,
  SegmentedControl,
  SheetModal,
  Tooltip,
  AmbientBackground,
} from '../components/ui';
import { ShareSheet } from '../components/ui/ShareSheet';
import { ReportSheet } from '../components/ui/ReportSheet';
import { useActionModals } from '../components/modals/ActionModalProvider';
import { useAuth } from '../lib/auth';
import { COPY } from '../content/copy';
import { type ConfessionDto, type CommentDto } from '@atrifiles/shared';

function formatRelativeTime(iso: string): string {
  try {
    const diffMs = Date.now() - new Date(iso).getTime();
    const mins = Math.floor(diffMs / 60_000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    if (days < 30) return `${days}d ago`;
    return new Date(iso).toLocaleDateString();
  } catch {
    return '';
  }
}

export function ConfessionsPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const sortParam = (searchParams.get('sort') || 'hot').toLowerCase() as 'hot' | 'new' | 'top';
  const rangeParam = (searchParams.get('range') || 'all').toLowerCase() as 'today' | 'week' | 'month' | 'all';

  const [activeSort, setActiveSort] = useState<'hot' | 'new' | 'top'>(
    ['hot', 'new', 'top'].includes(sortParam) ? sortParam : 'hot',
  );
  const [activeRange, setActiveRange] = useState<'today' | 'week' | 'month' | 'all'>(
    ['today', 'week', 'month', 'all'].includes(rangeParam) ? rangeParam : 'all',
  );

  const { openConfess } = useActionModals();
  const [shareTargetId, setShareTargetId] = useState<string | null>(null);
  const [reportTarget, setReportTarget] = useState<{ id: string; type: 'confession' | 'comment'; label: string } | null>(null);
  const [activeThreadConfession, setActiveThreadConfession] = useState<ConfessionDto | null>(null);

  // Comments state
  const [commentSort, setCommentSort] = useState<'best' | 'top' | 'new' | 'old'>('best');
  const [topCommentInput, setTopCommentInput] = useState('');
  const [replyingToCommentId, setReplyingToCommentId] = useState<string | null>(null);
  const [replyInputs, setReplyInputs] = useState<Record<string, string>>({});
  const [collapsedComments, setCollapsedComments] = useState<Record<string, boolean>>({});

  // Sync state to URL search parameters
  const updateSort = (newSort: 'hot' | 'new' | 'top') => {
    setActiveSort(newSort);
    const params: Record<string, string> = { sort: newSort };
    if (newSort === 'top') {
      params.range = activeRange;
    }
    setSearchParams(params, { replace: true });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const updateRange = (newRange: 'today' | 'week' | 'month' | 'all') => {
    setActiveRange(newRange);
    setSearchParams({ sort: 'top', range: newRange }, { replace: true });
  };

  // 1. Fetch Confessions Feed
  const { data: confessionsData, isLoading } = useQuery<{
    ok: boolean;
    confessions: ConfessionDto[];
  }>({
    queryKey: ['confessions', activeSort, activeRange],
    queryFn: async () => {
      const url = `/api/confessions?sort=${activeSort}&range=${activeRange}`;
      const res = await fetch(url, { credentials: 'include' });
      return res.json();
    },
    placeholderData: (previousData) => previousData,
    refetchInterval: 15_000,
  });

  // 2. Fetch Thread Comments for Active Modal
  const { data: commentsData, isLoading: isLoadingComments } = useQuery<{
    ok: boolean;
    comments: CommentDto[];
  }>({
    queryKey: ['confessions', 'comments', activeThreadConfession?.id, commentSort],
    queryFn: async () => {
      if (!activeThreadConfession?.id) return { ok: true, comments: [] };
      const res = await fetch(`/api/confessions/${activeThreadConfession.id}/comments?sort=${commentSort}`, {
        credentials: 'include',
      });
      return res.json();
    },
    enabled: Boolean(activeThreadConfession?.id),
  });

  // 3. Post Top-level Comment Mutation
  const postTopCommentMutation = useMutation({
    mutationFn: async (text: string) => {
      if (!activeThreadConfession) return;
      const res = await fetch(`/api/confessions/${activeThreadConfession.id}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ body: text }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || 'Failed to post comment');
      return data;
    },
    onSuccess: () => {
      setTopCommentInput('');
      queryClient.invalidateQueries({ queryKey: ['confessions', 'comments', activeThreadConfession?.id] });
      queryClient.invalidateQueries({ queryKey: ['confessions'] });
      toast.show({ title: 'Comment posted', type: 'success' });
    },
    onError: (err: any) => {
      toast.show({ title: 'Could not post comment', description: err.message, type: 'danger' });
    },
  });

  // 4. Post Nested Reply Mutation
  const postReplyMutation = useMutation({
    mutationFn: async ({ parentId, body }: { parentId: string; body: string }) => {
      if (!activeThreadConfession) return;
      const res = await fetch(`/api/confessions/${activeThreadConfession.id}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ body, parentId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || 'Failed to post reply');
      return data;
    },
    onSuccess: (_, vars) => {
      setReplyInputs((prev) => ({ ...prev, [vars.parentId]: '' }));
      setReplyingToCommentId(null);
      queryClient.invalidateQueries({ queryKey: ['confessions', 'comments', activeThreadConfession?.id] });
      queryClient.invalidateQueries({ queryKey: ['confessions'] });
      toast.show({ title: 'Reply posted', type: 'success' });
    },
    onError: (err: any) => {
      toast.show({ title: 'Could not post reply', description: err.message, type: 'danger' });
    },
  });

  // 5. Confession Vote Handler with Snapshot Rollback
  const handleVote = async (confession: ConfessionDto, desiredDirection: 1 | -1) => {
    const currentVote = confession.userVote;
    const currentScore = confession.score;
    const currentUpvotes = confession.upvotes;
    const currentDownvotes = confession.downvotes;

    const newVote = currentVote === desiredDirection ? 0 : desiredDirection;
    const delta = newVote - currentVote;

    // Optimistic UI update
    queryClient.setQueryData(['confessions', activeSort, activeRange], (old: any) => {
      if (!old?.confessions) return old;
      return {
        ...old,
        confessions: old.confessions.map((c: ConfessionDto) => {
          if (c.id === confession.id) {
            return {
              ...c,
              userVote: newVote,
              score: c.score + delta,
              upvotes: c.upvotes + (newVote === 1 ? 1 : currentVote === 1 ? -1 : 0),
              downvotes: c.downvotes + (newVote === -1 ? 1 : currentVote === -1 ? -1 : 0),
            };
          }
          return c;
        }),
      };
    });

    if (activeThreadConfession?.id === confession.id) {
      setActiveThreadConfession((prev) =>
        prev
          ? {
              ...prev,
              userVote: newVote,
              score: prev.score + delta,
              upvotes: prev.upvotes + (newVote === 1 ? 1 : currentVote === 1 ? -1 : 0),
              downvotes: prev.downvotes + (newVote === -1 ? 1 : currentVote === -1 ? -1 : 0),
            }
          : null,
      );
    }

    try {
      const res = await fetch(`/api/confessions/${confession.id}/vote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ vote: newVote }),
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error?.message || 'Vote failed');
      }

      // Sync server authoritative values
      if (data.ok) {
        queryClient.setQueryData(['confessions', activeSort, activeRange], (old: any) => {
          if (!old?.confessions) return old;
          return {
            ...old,
            confessions: old.confessions.map((c: ConfessionDto) =>
              c.id === confession.id ? { ...c, score: data.score, upvotes: data.upvotes, downvotes: data.downvotes, userVote: data.userVote } : c,
            ),
          };
        });
      }
    } catch (err: any) {
      // Rollback snapshot on failure
      queryClient.setQueryData(['confessions', activeSort, activeRange], (old: any) => {
        if (!old?.confessions) return old;
        return {
          ...old,
          confessions: old.confessions.map((c: ConfessionDto) =>
            c.id === confession.id
              ? {
                  ...c,
                  userVote: currentVote,
                  score: currentScore,
                  upvotes: currentUpvotes,
                  downvotes: currentDownvotes,
                }
              : c,
          ),
        };
      });

      toast.show({
        title: 'Vote not recorded',
        description: err.message,
        type: 'danger',
      });
    }
  };

  // 6. Comment Vote Handler
  const handleCommentVote = async (comment: CommentDto, desiredDirection: 1 | -1) => {
    const currentVote = comment.userVote;
    const newVote = currentVote === desiredDirection ? 0 : desiredDirection;
    const delta = newVote - currentVote;

    // Optimistic comment vote update
    queryClient.setQueryData(['confessions', 'comments', activeThreadConfession?.id, commentSort], (old: any) => {
      if (!old?.comments) return old;
      return {
        ...old,
        comments: old.comments.map((c: CommentDto) => {
          if (c.id === comment.id) {
            return { ...c, userVote: newVote, score: c.score + delta };
          }
          if (c.replies) {
            return {
              ...c,
              replies: c.replies.map((r: CommentDto) => (r.id === comment.id ? { ...r, userVote: newVote, score: r.score + delta } : r)),
            };
          }
          return c;
        }),
      };
    });

    try {
      const res = await fetch(`/api/confessions/comments/${comment.id}/vote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ vote: newVote }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || 'Vote failed');
    } catch (err: any) {
      toast.show({ title: 'Vote failed', description: err.message, type: 'danger' });
      queryClient.invalidateQueries({ queryKey: ['confessions', 'comments', activeThreadConfession?.id] });
    }
  };

  // 7. Edit Comment Mutation
  const editCommentMutation = useMutation({
    mutationFn: async ({ commentId, body }: { commentId: string; body: string }) => {
      const res = await fetch(`/api/confessions/comments/${commentId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ body }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || 'Failed to edit comment');
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['confessions', 'comments', activeThreadConfession?.id] });
      toast.show({ title: 'Comment updated', type: 'success' });
    },
    onError: (err: any) => {
      toast.show({ title: 'Could not edit comment', description: err.message, type: 'danger' });
    },
  });

  // 8. Delete Comment Mutation
  const deleteCommentMutation = useMutation({
    mutationFn: async (commentId: string) => {
      const res = await fetch(`/api/confessions/comments/${commentId}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || 'Failed to delete comment');
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['confessions', 'comments', activeThreadConfession?.id] });
      queryClient.invalidateQueries({ queryKey: ['confessions'] });
      toast.show({ title: 'Comment deleted', type: 'success' });
    },
    onError: (err: any) => {
      toast.show({ title: 'Could not delete comment', description: err.message, type: 'danger' });
    },
  });

  const { user } = useAuth();
  const isModOrAdmin = user?.role === 'admin' || user?.role === 'mod';

  const deleteConfessionMutation = useMutation({
    mutationFn: async (confessionId: string) => {
      const res = await fetch(`/api/confessions/${confessionId}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to delete confession');
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['confessions'] });
      toast.show({ title: 'Confession deleted', type: 'success' });
    },
    onError: (err: any) => {
      toast.show({ title: 'Could not delete confession', description: err.message, type: 'danger' });
    },
  });

  const confessionsList = confessionsData?.confessions || [];

  return (
    <PageTransition>
      <AmbientBackground intensity="low" />
      <Page maxWidth="960" className="py-6 relative z-10">
        <Stack gap={20}>
          {/* Header Row: Registered Copy */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/5 pb-4">
            <PageHeader
              eyebrow={COPY.confessions?.eyebrow || 'Confessions'}
              title={COPY.confessions?.title || 'Confessions'}
              description={COPY.confessions?.description || 'Anonymous confessions, reviewed by moderators before they appear.'}
            />

            <Button
              variant="primary"
              size="md"
              leftIcon={<Plus className="w-4 h-4" />}
              onClick={openConfess}
              className="shrink-0 self-start sm:self-auto cursor-pointer shadow-[0_0_16px_rgba(229,32,47,0.35)]"
            >
              Post a Confession
            </Button>
          </div>

          {/* Filter Bar: Hot / New / Top + Range */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <SegmentedControl
                options={[
                  { value: 'hot', label: 'Hot', icon: Flame },
                  { value: 'new', label: 'New', icon: Clock },
                  { value: 'top', label: 'Top', icon: TrendingUp },
                ]}
                value={activeSort}
                onChange={(val) => updateSort(val as 'hot' | 'new' | 'top')}
                ariaLabel="Confession feed sort"
              />

              {activeSort === 'top' && (
                <SegmentedControl
                  options={[
                    { value: 'today', label: 'Today' },
                    { value: 'week', label: 'Week' },
                    { value: 'month', label: 'Month' },
                    { value: 'all', label: 'All' },
                  ]}
                  value={activeRange}
                  onChange={(val) => updateRange(val as 'today' | 'week' | 'month' | 'all')}
                  ariaLabel="Top confessions time range"
                />
              )}
            </div>
          </div>

          {/* Confessions Stream */}
          <Section>
            {isLoading ? (
              <div className="space-y-4">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="p-5 rounded-2xl bg-white/[0.03] border border-white/10 animate-pulse">
                    <div className="flex items-center gap-2 mb-3">
                      <div className="w-20 h-5 rounded bg-white/10" />
                      <div className="w-16 h-4 rounded bg-white/5" />
                    </div>
                    <div className="w-full h-12 rounded bg-white/5 mb-3" />
                    <div className="w-32 h-6 rounded bg-white/10" />
                  </div>
                ))}
              </div>
            ) : confessionsList.length === 0 ? (
              <div className="p-12 text-center rounded-2xl bg-white/[0.02] border border-white/5 space-y-3">
                <span className="text-3xl">💬</span>
                <p className="text-base font-semibold text-white">No confessions found</p>
                <p className="text-xs text-[#8E8E9A] max-w-sm mx-auto">
                  {activeSort === 'top'
                    ? 'No confessions found for this time range. Try switching to "All" or "Hot".'
                    : 'Be the first operative to break the silence and post an anonymous confession.'}
                </p>
                <Button variant="secondary" size="sm" onClick={openConfess}>
                  Post a Confession
                </Button>
              </div>
            ) : (
              <div className="space-y-4">
                {confessionsList.map((c) => {
                  const isRecent = Date.now() - new Date(c.createdAt).getTime() < 10 * 60 * 1000;
                  const displayScore = isRecent ? '•' : c.score;

                  return (
                    <div
                      key={c.id}
                      className="p-5 rounded-2xl bg-white/[0.035] border border-white/10 hover:border-white/20 transition-all text-left space-y-3 relative group backdrop-blur-xl shadow-lg"
                    >
                      {/* Top Meta Line */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <Avatar name={c.authorHandle || `Anon_${c.sequentialId}`} size="xs" />
                          <span className="text-xs font-bold text-white font-sans">
                            @{c.authorHandle || `Anon${c.sequentialId}`}
                          </span>
                          <span className="text-xs font-mono font-bold text-[#FF5A66]">
                            #{c.sequentialId}
                          </span>
                          <Badge variant="neutral" size="sm">
                            {c.category}
                          </Badge>
                          {c.forLabel && (
                            <span className="text-xs font-semibold text-[#FF5A66] font-sans">
                              {c.forLabel}
                            </span>
                          )}
                        </div>

                        <Tooltip content={new Date(c.createdAt).toLocaleString()}>
                          <span className="text-[11px] font-mono text-[#8E8E9A] cursor-help">
                            {formatRelativeTime(c.createdAt)}
                          </span>
                        </Tooltip>
                      </div>

                      {/* Main Confession Body */}
                      <p className="text-sm sm:text-base text-[#ECECF1] leading-relaxed font-sans select-text whitespace-pre-wrap">
                        "{c.body}"
                      </p>

                      {/* Actions Bar */}
                      <div className="flex items-center justify-between pt-3 border-t border-white/5 select-none">
                        {/* Up / Down Votes */}
                        <div className="flex items-center gap-1 bg-white/[0.04] p-1 rounded-xl border border-white/10">
                          <button
                            type="button"
                            aria-label="Upvote confession"
                            aria-pressed={c.userVote === 1}
                            onClick={() => handleVote(c, 1)}
                            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                              c.userVote === 1
                                ? 'bg-[#FF3B47]/20 text-[#FF5A66]'
                                : 'text-[#8E8E9A] hover:text-white hover:bg-white/5'
                            }`}
                          >
                            <ArrowBigUp className="w-4 h-4" />
                          </button>

                          <span className="text-xs font-mono font-bold px-1 min-w-[20px] text-center text-white">
                            {displayScore}
                          </span>

                          <button
                            type="button"
                            aria-label="Downvote confession"
                            aria-pressed={c.userVote === -1}
                            onClick={() => handleVote(c, -1)}
                            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                              c.userVote === -1
                                ? 'bg-[#FF3B47]/20 text-[#FF5A66]'
                                : 'text-[#8E8E9A] hover:text-white hover:bg-white/5'
                            }`}
                          >
                            <ArrowBigDown className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="flex items-center gap-2">
                          {/* Comments Button */}
                          <button
                            type="button"
                            onClick={() => setActiveThreadConfession(c)}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.04] border border-white/10 hover:border-white/20 text-xs font-sans text-white/90 hover:text-white transition-all cursor-pointer"
                          >
                            <MessageSquare className="w-3.5 h-3.5 text-[#8E8E9A]" />
                            <span>
                              {c.commentCount} {c.commentCount === 1 ? 'comment' : 'comments'}
                            </span>
                          </button>

                          {/* Share Card Trigger */}
                          <button
                            type="button"
                            aria-label="Share card"
                            onClick={() => setShareTargetId(c.id)}
                            className="p-2 rounded-xl text-[#8E8E9A] hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
                          >
                            <Share2 className="w-4 h-4" />
                          </button>

                          {/* Admin / Mod Direct Delete */}
                          {isModOrAdmin && (
                            <button
                              type="button"
                              aria-label="Delete confession"
                              title="Delete Confession (Admin/Mod)"
                              onClick={() => {
                                if (window.confirm(`Delete confession #${c.sequentialId}?`)) {
                                  deleteConfessionMutation.mutate(c.id);
                                }
                              }}
                              className="p-2 rounded-xl text-[#8E8E9A] hover:text-[#FF5A66] hover:bg-[#FF3B47]/10 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Section>
        </Stack>
      </Page>

      {/* Share Card Sheet */}
      {shareTargetId && (
        <ShareSheet
          isOpen={Boolean(shareTargetId)}
          onClose={() => setShareTargetId(null)}
          type="confession"
          id={shareTargetId}
        />
      )}

      {/* Report Modal */}
      {reportTarget && (
        <ReportSheet
          isOpen={Boolean(reportTarget)}
          onClose={() => setReportTarget(null)}
          targetType={reportTarget.type}
          targetId={reportTarget.id}
          targetLabel={reportTarget.label}
        />
      )}

      {/* Thread Details & Nested Comments Modal */}
      <SheetModal
        isOpen={Boolean(activeThreadConfession)}
        onClose={() => {
          setActiveThreadConfession(null);
          setReplyingToCommentId(null);
        }}
        title={activeThreadConfession ? `Confession #${activeThreadConfession.sequentialId}` : 'Thread'}
      >
        <div className="space-y-4 text-left font-sans select-text">
          {/* Original Confession Card */}
          {activeThreadConfession && (
            <div className="p-4 rounded-2xl bg-white/[0.04] border border-white/10 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <Avatar name={activeThreadConfession.authorHandle || `Anon_${activeThreadConfession.sequentialId}`} size="xs" />
                  <span className="text-xs font-bold text-white">
                    @{activeThreadConfession.authorHandle || `Anon${activeThreadConfession.sequentialId}`}
                  </span>
                  <Badge variant="neutral" size="sm">
                    {activeThreadConfession.category}
                  </Badge>
                </div>
                <span className="text-[11px] font-mono text-[#8E8E9A]">
                  {formatRelativeTime(activeThreadConfession.createdAt)}
                </span>
              </div>
              <p className="text-sm sm:text-base text-white leading-relaxed">
                "{activeThreadConfession.body}"
              </p>
              {activeThreadConfession.forLabel && (
                <span className="text-xs font-semibold text-[#FF5A66] block">
                  {activeThreadConfession.forLabel}
                </span>
              )}
            </div>
          )}

          {/* Top-level Comment Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (topCommentInput.trim()) {
                postTopCommentMutation.mutate(topCommentInput.trim());
              }
            }}
            className="space-y-2 pt-2 border-t border-white/10"
          >
            <div className="relative">
              <textarea
                placeholder="Add a comment..."
                value={topCommentInput}
                onChange={(e) => setTopCommentInput(e.target.value)}
                maxLength={800}
                rows={2}
                className="w-full p-3 rounded-xl bg-white/[0.04] border border-white/10 text-white text-xs font-sans focus:border-[#FF3B47] outline-none resize-none"
              />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono text-[#8E8E9A]">
                {topCommentInput.length}/800
              </span>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                disabled={!topCommentInput.trim() || postTopCommentMutation.isPending}
              >
                {postTopCommentMutation.isPending ? 'Posting...' : 'Comment'}
              </Button>
            </div>
          </form>

          {/* Comment Sort Selector */}
          <div className="flex items-center justify-between pt-2 border-t border-white/10">
            <span className="text-xs font-mono font-semibold text-[#8E8E9A]">
              Comments ({activeThreadConfession?.commentCount || 0})
            </span>
            <SegmentedControl
              options={[
                { value: 'best', label: 'Best' },
                { value: 'top', label: 'Top' },
                { value: 'new', label: 'New' },
                { value: 'old', label: 'Old' },
              ]}
              value={commentSort}
              onChange={(v) => setCommentSort(v as any)}
              size="sm"
              ariaLabel="Comment sort order"
            />
          </div>

          {/* Threaded Comments List */}
          <div className="space-y-3 pt-2">
            {isLoadingComments ? (
              <div className="space-y-2">
                {[1, 2].map((i) => (
                  <div key={i} className="p-3 rounded-xl bg-white/[0.02] border border-white/5 animate-pulse h-16" />
                ))}
              </div>
            ) : (commentsData?.comments || []).length === 0 ? (
              <p className="text-xs text-[#8E8E9A] text-center py-6">
                No comments yet. Start the conversation!
              </p>
            ) : (
              (commentsData?.comments || []).map((comment) => (
                <ThreadCommentNode
                  key={comment.id}
                  comment={comment}
                  confessionAuthorId={activeThreadConfession?.id || ''}
                  depth={0}
                  onVote={handleCommentVote}
                  replyingToId={replyingToCommentId}
                  onSetReplying={(id) => setReplyingToCommentId(id)}
                  replyInput={replyInputs[comment.id] || ''}
                  onChangeReplyInput={(val) => setReplyInputs((prev) => ({ ...prev, [comment.id]: val }))}
                  onSubmitReply={(parentId, text) => postReplyMutation.mutate({ parentId, body: text })}
                  isReplying={postReplyMutation.isPending}
                  onReport={(id, label) => setReportTarget({ id, type: 'comment', label })}
                  onEdit={(id, body) => editCommentMutation.mutate({ commentId: id, body })}
                  onDelete={(id) => deleteCommentMutation.mutate(id)}
                  isCollapsed={Boolean(collapsedComments[comment.id]) || comment.score <= -5}
                  onToggleCollapse={(id) => setCollapsedComments((prev) => ({ ...prev, [id]: !prev[id] }))}
                />
              ))
            )}
          </div>
        </div>
      </SheetModal>
    </PageTransition>
  );
}

/**
 * Recursive Thread Comment Node Component
 */
interface ThreadCommentNodeProps {
  comment: CommentDto;
  confessionAuthorId: string;
  depth: number;
  onVote: (comment: CommentDto, direction: 1 | -1) => void;
  replyingToId: string | null;
  onSetReplying: (id: string | null) => void;
  replyInput: string;
  onChangeReplyInput: (val: string) => void;
  onSubmitReply: (parentId: string, body: string) => void;
  isReplying: boolean;
  onReport: (id: string, label: string) => void;
  onEdit: (id: string, body: string) => void;
  onDelete: (id: string) => void;
  isCollapsed: boolean;
  onToggleCollapse: (id: string) => void;
}

function ThreadCommentNode({
  comment,
  confessionAuthorId,
  depth,
  onVote,
  replyingToId,
  onSetReplying,
  replyInput,
  onChangeReplyInput,
  onSubmitReply,
  isReplying,
  onReport,
  onEdit,
  onDelete,
  isCollapsed,
  onToggleCollapse,
}: ThreadCommentNodeProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editText, setEditText] = useState(comment.body);
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const isReplyingToThis = replyingToId === comment.id;
  const isDeleted = comment.status === 'deleted';

  if (isCollapsed) {
    return (
      <div
        className="p-2 rounded-xl bg-white/[0.02] border border-white/5 flex items-center justify-between text-xs cursor-pointer hover:bg-white/[0.04]"
        onClick={() => onToggleCollapse(comment.id)}
      >
        <span className="font-semibold text-[#8E8E9A]">
          {comment.aliasLabel} {comment.isOp && <span className="text-[#FF5A66] ml-1">[OP]</span>} ·{' '}
          {(comment.replies?.length || 0) + (comment.repliesRemaining || 0)} replies
        </span>
        <ChevronRight className="w-3.5 h-3.5 text-[#8E8E9A]" />
      </div>
    );
  }

  return (
    <div className={`relative ${depth > 0 ? 'ml-3 sm:ml-4 pl-2.5 sm:pl-3 border-l border-white/10' : ''}`}>
      <div className="p-3 rounded-xl bg-white/[0.025] border border-white/5 space-y-2 text-left">
        {/* Header */}
        <div className="flex items-center justify-between text-xs">
          <div className="flex items-center gap-1.5">
            {/* Thread collapse trigger */}
            <button
              type="button"
              onClick={() => onToggleCollapse(comment.id)}
              className="p-0.5 text-[#8E8E9A] hover:text-white rounded"
            >
              <ChevronDown className="w-3.5 h-3.5" />
            </button>

            {/* Exactly ONE OP badge or Alias */}
            <span className={`font-semibold ${comment.isOp ? 'text-[#FF5A66]' : 'text-white/90'}`}>
              {comment.aliasLabel}
            </span>
            {comment.isOp && (
              <Badge variant="accent" size="sm" className="px-1 py-0 text-[10px]">
                OP
              </Badge>
            )}

            <Tooltip content={new Date(comment.createdAt).toLocaleString()}>
              <span className="text-[10px] font-mono text-[#8E8E9A] ml-1">
                {formatRelativeTime(comment.createdAt)}
              </span>
            </Tooltip>
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              className="p-1 text-[#8E8E9A] hover:text-white rounded"
            >
              <MoreVertical className="w-3.5 h-3.5" />
            </button>

            {isMenuOpen && (
              <div className="absolute right-0 top-6 z-30 w-32 py-1 rounded-xl bg-[#121218] border border-white/15 shadow-xl text-xs space-y-0.5">
                {comment.isMine && !isDeleted && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setIsMenuOpen(false);
                        setIsEditing(true);
                      }}
                      className="w-full px-2.5 py-1.5 text-left text-[#8E8E9A] hover:text-white hover:bg-white/5 flex items-center gap-1.5 cursor-pointer"
                    >
                      <Edit3 className="w-3 h-3" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsMenuOpen(false);
                        if (window.confirm('Are you sure you want to delete this comment?')) {
                          onDelete(comment.id);
                        }
                      }}
                      className="w-full px-2.5 py-1.5 text-left text-[#FF5A66] hover:bg-[#FF3B47]/10 flex items-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Delete</span>
                    </button>
                  </>
                )}
                {!comment.isMine && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsMenuOpen(false);
                      onReport(comment.id, `Comment by ${comment.aliasLabel}`);
                    }}
                    className="w-full px-2.5 py-1.5 text-left text-[#8E8E9A] hover:text-[#FF5A66] hover:bg-white/5 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Flag className="w-3 h-3" />
                    <span>Report</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Comment Body */}
        {isEditing ? (
          <div className="space-y-1.5">
            <textarea
              value={editText}
              onChange={(e) => setEditText(e.target.value)}
              className="w-full p-2 rounded-lg bg-white/[0.04] border border-white/10 text-white text-xs font-sans outline-none resize-none"
              rows={2}
            />
            <div className="flex items-center gap-2 justify-end">
              <Button size="sm" variant="ghost" onClick={() => setIsEditing(false)}>
                Cancel
              </Button>
              <Button
                size="sm"
                variant="primary"
                onClick={() => {
                  onEdit(comment.id, editText.trim());
                  setIsEditing(false);
                }}
              >
                Save
              </Button>
            </div>
          </div>
        ) : (
          <p className={`text-xs text-white/90 leading-relaxed font-sans select-text ${isDeleted ? 'italic text-[#8E8E9A]' : ''}`}>
            {comment.body}
          </p>
        )}

        {/* Action Row */}
        {!isDeleted && (
          <div className="flex items-center gap-3 pt-1 text-xs select-none">
            {/* Votes */}
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                aria-label="Upvote comment"
                onClick={() => onVote(comment, 1)}
                className={`p-1 rounded transition-colors cursor-pointer ${
                  comment.userVote === 1 ? 'text-[#FF5A66]' : 'text-[#8E8E9A] hover:text-white'
                }`}
              >
                <ArrowBigUp className="w-3.5 h-3.5" />
              </button>
              <span className="text-[11px] font-mono font-bold text-white min-w-[14px] text-center">
                {comment.score}
              </span>
              <button
                type="button"
                aria-label="Downvote comment"
                onClick={() => onVote(comment, -1)}
                className={`p-1 rounded transition-colors cursor-pointer ${
                  comment.userVote === -1 ? 'text-[#FF5A66]' : 'text-[#8E8E9A] hover:text-white'
                }`}
              >
                <ArrowBigDown className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Reply Trigger */}
            <button
              type="button"
              onClick={() => onSetReplying(isReplyingToThis ? null : comment.id)}
              className="flex items-center gap-1 text-[#8E8E9A] hover:text-white font-semibold cursor-pointer"
            >
              <CornerDownRight className="w-3 h-3" />
              <span>Reply</span>
            </button>
          </div>
        )}

        {/* Inline Reply Composer */}
        {isReplyingToThis && (
          <div className="pt-2 mt-2 border-t border-white/10 space-y-2">
            <textarea
              placeholder={`Reply to ${comment.aliasLabel}...`}
              value={replyInput}
              onChange={(e) => onChangeReplyInput(e.target.value)}
              rows={2}
              autoFocus
              className="w-full p-2.5 rounded-xl bg-white/[0.04] border border-white/10 text-white text-xs font-sans focus:border-[#FF3B47] outline-none resize-none"
            />
            <div className="flex items-center justify-end gap-2">
              <Button size="sm" variant="ghost" onClick={() => onSetReplying(null)}>
                Cancel
              </Button>
              <Button
                size="sm"
                variant="primary"
                disabled={!replyInput.trim() || isReplying}
                onClick={() => onSubmitReply(comment.id, replyInput.trim())}
              >
                {isReplying ? 'Replying...' : 'Reply'}
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Nested Replies */}
      {comment.replies && comment.replies.length > 0 && (
        <div className="space-y-2 mt-2">
          {comment.replies.map((reply) => (
            <ThreadCommentNode
              key={reply.id}
              comment={reply}
              confessionAuthorId={confessionAuthorId}
              depth={depth + 1}
              onVote={onVote}
              replyingToId={replyingToId}
              onSetReplying={onSetReplying}
              replyInput={replyInput}
              onChangeReplyInput={onChangeReplyInput}
              onSubmitReply={onSubmitReply}
              isReplying={isReplying}
              onReport={onReport}
              onEdit={onEdit}
              onDelete={onDelete}
              isCollapsed={isCollapsed}
              onToggleCollapse={onToggleCollapse}
            />
          ))}
        </div>
      )}
    </div>
  );
}
