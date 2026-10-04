import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Flame,
  Plus,
  ArrowBigUp,
  ArrowBigDown,
  MessageSquare,
  Share2,
} from 'lucide-react';
import {
  Button,
  GlowCard,
  Badge,
  PageTransition,
  Page,
  Section,
  Stack,
  PageHeader,
  useToast,
  Tabs,
  SheetModal,
} from '../components/ui';
import { ConfessionModal } from '../components/confessions/ConfessionModal';
import { ShareSheet } from '../components/ui/ShareSheet';
import { type ConfessionDto, type CommentDto } from '@atrifiles/shared';

export function ConfessionsPage() {
  const toast = useToast();
  const queryClient = useQueryClient();

  const [activeSort, setActiveSort] = useState<'hot' | 'new' | 'top'>('hot');
  const [isSubmitModalOpen, setIsSubmitModalOpen] = useState(false);
  const [shareTargetId, setShareTargetId] = useState<string | null>(null);
  const [activeThreadConfession, setActiveThreadConfession] = useState<ConfessionDto | null>(null);
  const [commentInput, setCommentInput] = useState('');

  // 1. Fetch Public Confessions Feed
  const { data: confessionsData, isLoading } = useQuery<{
    ok: boolean;
    confessions: ConfessionDto[];
  }>({
    queryKey: ['confessions', activeSort],
    queryFn: async () => {
      const res = await fetch('/api/confessions', { credentials: 'include' });
      return res.json();
    },
    refetchInterval: 10_000,
  });

  // 2. Fetch Thread Comments when thread modal is open
  const { data: commentsData } = useQuery<{
    ok: boolean;
    comments: CommentDto[];
  }>({
    queryKey: ['confessions', 'comments', activeThreadConfession?.id],
    queryFn: async () => {
      if (!activeThreadConfession) return { ok: true, comments: [] };
      const res = await fetch(`/api/confessions/${activeThreadConfession.id}/comments`, {
        credentials: 'include',
      });
      return res.json();
    },
    enabled: Boolean(activeThreadConfession),
    refetchInterval: 5_000,
  });

  // 3. Voting Mutation with Optimistic UI
  const voteMutation = useMutation({
    mutationFn: async ({ id, vote }: { id: string; vote: number }) => {
      const res = await fetch(`/api/confessions/${id}/vote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ vote }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || data.error || 'Failed to vote');
      return data;
    },
    onMutate: async ({ id, vote }) => {
      await queryClient.cancelQueries({ queryKey: ['confessions'] });
      const previousData = queryClient.getQueryData(['confessions', activeSort]);

      queryClient.setQueryData(['confessions', activeSort], (old: any) => {
        if (!old?.confessions) return old;
        return {
          ...old,
          confessions: old.confessions.map((c: ConfessionDto) => {
            if (c.id !== id) return c;
            const voteDiff = vote - c.userVote;
            return {
              ...c,
              userVote: vote,
              score: c.score + voteDiff,
            };
          }),
        };
      });

      return { previousData };
    },
    onError: (err: any, _, context) => {
      if (context?.previousData) {
        queryClient.setQueryData(['confessions', activeSort], context.previousData);
      }
      toast.danger('Vote Error', err.message);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['confessions'] });
    },
  });

  // 4. Post Comment Mutation
  const postCommentMutation = useMutation({
    mutationFn: async () => {
      if (!activeThreadConfession || !commentInput.trim()) return;
      const res = await fetch(`/api/confessions/${activeThreadConfession.id}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ body: commentInput.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error?.message || data.error || 'Failed to post comment');
      return data;
    },
    onSuccess: () => {
      toast.success('Comment Posted', 'Your anonymous reply has been added.');
      setCommentInput('');
      queryClient.invalidateQueries({ queryKey: ['confessions', 'comments', activeThreadConfession?.id] });
      queryClient.invalidateQueries({ queryKey: ['confessions'] });
    },
    onError: (err: any) => {
      toast.danger('Comment Failed', err.message);
    },
  });

  const handleVote = (confession: ConfessionDto, direction: 1 | -1) => {
    const nextVote = confession.userVote === direction ? 0 : direction;
    voteMutation.mutate({ id: confession.id, vote: nextVote });
  };

  const confessionsList = confessionsData?.confessions || [];

  return (
    <PageTransition>
      <Page maxWidth="960" className="relative z-10 text-left font-sans">
        <Stack gap={28}>
          <PageHeader
            eyebrow="ANONYMOUS CAMPUS VOICES"
            title="Confessions"
            description="Unfiltered thoughts, campus stories, and appreciations. Moderated before publication with zero author leakage."
            actions={
              <Button
                variant="primary"
                size="sm"
                data-testid="confession-submit-trigger"
                leftIcon={<Plus className="w-4 h-4" />}
                onClick={() => setIsSubmitModalOpen(true)}
                className="shadow-[0_0_16px_rgba(229,32,47,0.35)]"
              >
                Submit Confession
              </Button>
            }
          />

          {/* Sort Tabs */}
          <Tabs
            items={[
              { id: 'hot', label: '🔥 Hot' },
              { id: 'new', label: '✨ New' },
              { id: 'top', label: '🏆 Top' },
            ]}
            activeId={activeSort}
            onChange={(id) => setActiveSort(id as any)}
          />

          {/* Feed List */}
          <Section>
            {isLoading ? (
              <div className="space-y-4">
                {[1, 2, 3].map((i) => (
                  <GlowCard key={i} intensity="low" className="p-5 h-36 animate-pulse bg-white/[0.02]">
                    <div className="w-full h-full" />
                  </GlowCard>
                ))}
              </div>
            ) : confessionsList.length === 0 ? (
              <GlowCard intensity="low" className="p-12 text-center space-y-3">
                <Flame className="w-10 h-10 text-[#8E8E9A]/40 mx-auto" />
                <h3 className="text-sm font-bold text-white font-sans">No confessions yet</h3>
                <p className="text-xs text-[#8E8E9A] max-w-sm mx-auto">
                  Be the first student to anonymously share a thought, appreciation, or secret story.
                </p>
                <Button variant="primary" size="sm" onClick={() => setIsSubmitModalOpen(true)} className="mt-2">
                  Submit Confession
                </Button>
              </GlowCard>
            ) : (
              <div className="space-y-4">
                {confessionsList.map((c) => {
                  return (
                    <GlowCard
                      key={c.id}
                      intensity="low"
                      className="p-5 flex flex-col justify-between gap-4 text-left border border-white/10 hover:border-white/20 transition-all"
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <Badge variant="accent" size="sm">
                              #{c.sequentialId || '1'}
                            </Badge>
                            <Badge variant="neutral" size="sm">
                              {c.category}
                            </Badge>
                            {c.forLabel && (
                              <span className="text-xs font-semibold text-[#FF5A66] font-sans">
                                {c.forLabel}
                              </span>
                            )}
                          </div>

                          <span className="text-[10px] font-mono text-[#8E8E9A]">
                            {new Date(c.createdAt).toLocaleDateString()}
                          </span>
                        </div>

                        <p className="text-sm sm:text-base text-[#ECECF1] leading-relaxed font-sans select-text">
                          "{c.body}"
                        </p>
                      </div>

                      {/* Footer: Reddit-style Up/Down votes, comments trigger, and share */}
                      <div className="flex items-center justify-between pt-3 border-t border-white/5">
                        {/* Vote Controls */}
                        <div className="flex items-center gap-1 bg-white/[0.04] p-1 rounded-xl border border-white/10">
                          <button
                            type="button"
                            aria-label="Upvote confession"
                            aria-pressed={c.userVote === 1}
                            onClick={() => handleVote(c, 1)}
                            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                              c.userVote === 1
                                ? 'bg-[#E5202F]/20 text-[#FF5A66]'
                                : 'text-[#8E8E9A] hover:text-white'
                            }`}
                          >
                            <ArrowBigUp className="w-5 h-5" />
                          </button>

                          <span className={`text-xs font-mono font-bold px-1 ${
                            c.userVote === 1 ? 'text-[#FF5A66]' : c.userVote === -1 ? 'text-[#5E9EFF]' : 'text-white'
                          }`}>
                            {c.score}
                          </span>

                          <button
                            type="button"
                            aria-label="Downvote confession"
                            aria-pressed={c.userVote === -1}
                            onClick={() => handleVote(c, -1)}
                            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                              c.userVote === -1
                                ? 'bg-[#5E9EFF]/20 text-[#5E9EFF]'
                                : 'text-[#8E8E9A] hover:text-white'
                            }`}
                          >
                            <ArrowBigDown className="w-5 h-5" />
                          </button>
                        </div>

                        {/* Comments and Share actions */}
                        <div className="flex items-center gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            leftIcon={<MessageSquare className="w-4 h-4" />}
                            onClick={() => setActiveThreadConfession(c)}
                            className="text-xs text-[#8E8E9A] hover:text-white"
                          >
                            {c.commentCount || 0} Replies
                          </Button>

                          <Button
                            variant="ghost"
                            size="sm"
                            leftIcon={<Share2 className="w-4 h-4" />}
                            onClick={() => setShareTargetId(c.id)}
                            className="text-xs text-[#8E8E9A] hover:text-white"
                          >
                            Share
                          </Button>
                        </div>
                      </div>
                    </GlowCard>
                  );
                })}
              </div>
            )}
          </Section>
        </Stack>
      </Page>

      {/* Confession Submission Modal */}
      <ConfessionModal
        isOpen={isSubmitModalOpen}
        onClose={() => setIsSubmitModalOpen(false)}
      />

      {/* Thread Details & Nested Comments Modal */}
      <SheetModal
        isOpen={Boolean(activeThreadConfession)}
        onClose={() => setActiveThreadConfession(null)}
        title={activeThreadConfession ? `Confession #${activeThreadConfession.sequentialId}` : 'Thread'}
      >
        <div className="space-y-4 text-left font-sans">
          {activeThreadConfession && (
            <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 space-y-2">
              <p className="text-sm text-white leading-relaxed">
                "{activeThreadConfession.body}"
              </p>
              {activeThreadConfession.forLabel && (
                <span className="text-xs font-semibold text-[#FF5A66] block">
                  {activeThreadConfession.forLabel}
                </span>
              )}
            </div>
          )}

          {/* Comment composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              postCommentMutation.mutate();
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              placeholder="Add an anonymous reply..."
              value={commentInput}
              onChange={(e) => setCommentInput(e.target.value)}
              className="flex-1 h-11 px-3.5 rounded-xl bg-white/[0.04] border border-white/10 text-white text-xs font-sans focus:border-[#E5202F] outline-none"
              maxLength={800}
            />
            <Button
              type="submit"
              variant="primary"
              size="md"
              disabled={!commentInput.trim() || postCommentMutation.isPending}
              isLoading={postCommentMutation.isPending}
            >
              Reply
            </Button>
          </form>

          {/* Comments list */}
          <div className="space-y-2.5 pt-2">
            {commentsData?.comments && commentsData.comments.length === 0 ? (
              <div className="py-8 text-center text-xs text-[#8E8E9A]">
                No replies yet. Be the first to comment.
              </div>
            ) : (
              commentsData?.comments?.map((comment) => (
                <div
                  key={comment.id}
                  className="p-3.5 rounded-xl bg-white/[0.02] border border-white/5 space-y-1.5 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <span className={`font-bold font-mono ${comment.isOp ? 'text-[#FF5A66]' : 'text-white'}`}>
                        {comment.aliasLabel}
                      </span>
                      {comment.isOp && (
                        <Badge variant="accent" size="sm">OP</Badge>
                      )}
                    </div>
                    <span className="text-[10px] font-mono text-[#8E8E9A]">
                      {new Date(comment.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <p className="text-[#ECECF1] leading-relaxed">{comment.body}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </SheetModal>

      {/* Share Card Modal */}
      {shareTargetId && (
        <ShareSheet
          isOpen={Boolean(shareTargetId)}
          onClose={() => setShareTargetId(null)}
          type="confession"
          id={shareTargetId}
          title="Share Confession Card"
        />
      )}
    </PageTransition>
  );
}
