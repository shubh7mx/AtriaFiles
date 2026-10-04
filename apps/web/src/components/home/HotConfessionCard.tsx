import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Flame, MessageSquare, ArrowBigUp, ArrowBigDown } from 'lucide-react';
import { Badge, Tooltip, Avatar } from '../ui';
import { type ConfessionDto } from '@atrifiles/shared';

export interface HotConfessionCardProps {
  confession: ConfessionDto | null | undefined;
  isLoading?: boolean;
  onVote?: (confession: ConfessionDto, direction: 1 | -1) => void;
}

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

export const HotConfessionCard: React.FC<HotConfessionCardProps> = ({
  confession,
  isLoading = false,
  onVote,
}) => {
  const navigate = useNavigate();

  // 1. Loading Skeleton State
  if (isLoading) {
    return (
      <div className="hot-card-container w-full">
        <div className="hot-card-aura-1" />
        <div className="hot-card-aura-2" />
        <div className="hot-confession-card p-5 text-left select-none animate-pulse">
          <div className="flex items-center gap-2 mb-3">
            <div className="w-24 h-5 rounded-full bg-white/10" />
            <div className="w-16 h-4 rounded bg-white/5" />
          </div>
          <div className="w-full h-12 rounded bg-white/5 mb-3" />
          <div className="flex items-center gap-3">
            <div className="w-16 h-6 rounded bg-white/10" />
            <div className="w-20 h-6 rounded bg-white/10" />
          </div>
        </div>
      </div>
    );
  }

  // 2. Empty / Fallback State
  if (!confession) {
    return (
      <div className="hot-card-container w-full">
        <div className="hot-card-aura-1" />
        <div className="hot-card-aura-2" />
        <div className="hot-confession-card p-5 text-left select-none">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold uppercase tracking-wider bg-[#FF3B47]/15 border border-[#FF3B47]/30 text-[#FF5A66] shadow-[0_0_12px_rgba(255,59,71,0.25)]">
              <Flame className="w-3.5 h-3.5 text-[#FF5A66] animate-pulse" />
              <span>HOT RIGHT NOW</span>
            </span>
          </div>
          <p className="text-sm sm:text-base font-semibold text-white/90 mb-1">
            Nothing trending yet. Be the first to confess.
          </p>
          <p className="text-xs text-[#8E8E9A] mb-3">
            Spark the campus conversation by posting an anonymous confession.
          </p>
          <Link
            to="/confessions"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#FF5A66] hover:text-white transition-colors"
          >
            <span>Post a Confession</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    );
  }

  // 3. Active Hot Confession Card matching ConfessionCard design
  const isRecent = Date.now() - new Date(confession.createdAt).getTime() < 10 * 60 * 1000;
  const displayScore = isRecent ? '•' : confession.score;

  return (
    <div className="hot-card-container w-full">
      {/* Organic Living Fiery Ambient Heat Layers */}
      <div className="hot-card-aura-1" />
      <div className="hot-card-aura-2" />

      <div
        onClick={() => navigate('/confessions')}
        className="hot-confession-card group block p-5 text-left select-text transition-all cursor-pointer"
      >
        {/* Top Header Row */}
        <div className="flex items-center justify-between gap-3 mb-3 select-none">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold uppercase tracking-wider bg-[#FF3B47]/15 border border-[#FF3B47]/30 text-[#FF5A66] shadow-[0_0_12px_rgba(255,59,71,0.25)]">
              <Flame className="w-3.5 h-3.5 text-[#FF5A66] animate-bounce [animation-duration:2.5s]" />
              <span>HOT RIGHT NOW</span>
            </span>

            <Avatar name={confession.authorHandle || `Anon_${confession.sequentialId}`} size="xs" />
            <span className="text-xs font-bold text-white font-sans">
              @{confession.authorHandle || `Anon${confession.sequentialId}`}
            </span>

            <span className="text-xs font-mono font-bold text-[#FF5A66]">
              #{confession.sequentialId}
            </span>

            <Badge variant="neutral" size="sm">
              {confession.category}
            </Badge>

            {confession.forLabel && (
              <span className="text-xs font-semibold text-[#FF5A66] font-sans truncate max-w-[200px] sm:max-w-xs">
                {confession.forLabel}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <Tooltip content={new Date(confession.createdAt).toLocaleString()}>
              <span className="text-[11px] font-mono text-[#8E8E9A]">
                {formatRelativeTime(confession.createdAt)}
              </span>
            </Tooltip>

            <Link
              to="/confessions?sort=hot"
              onClick={(e) => e.stopPropagation()}
              className="hidden sm:inline-flex items-center gap-1 text-xs font-semibold text-[#FF5A66] hover:text-white transition-colors ml-2"
            >
              <span>See all</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
            </Link>
          </div>
        </div>

        {/* Main Confession Body (clamped to 4 lines, sans font) */}
        <p className="text-sm sm:text-base text-[#ECECF1] leading-relaxed font-sans line-clamp-4 mb-4 select-text">
          "{confession.body}"
        </p>

        {/* Footer Actions Row */}
        <div className="flex items-center justify-between pt-3 border-t border-white/5 select-none">
          <div className="flex items-center gap-3">
            {/* Vote Controls */}
            <div
              className="flex items-center gap-1 bg-white/[0.04] p-1 rounded-xl border border-white/10"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                aria-label="Upvote confession"
                aria-pressed={confession.userVote === 1}
                onClick={() => onVote?.(confession, 1)}
                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                  confession.userVote === 1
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
                aria-pressed={confession.userVote === -1}
                onClick={() => onVote?.(confession, -1)}
                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                  confession.userVote === -1
                    ? 'bg-[#FF3B47]/20 text-[#FF5A66]'
                    : 'text-[#8E8E9A] hover:text-white hover:bg-white/5'
                }`}
              >
                <ArrowBigDown className="w-4 h-4" />
              </button>
            </div>

            {/* Comment Count */}
            <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.04] border border-white/10 text-xs font-sans text-white/90">
              <MessageSquare className="w-3.5 h-3.5 text-[#8E8E9A]" />
              <span>
                {confession.commentCount} {confession.commentCount === 1 ? 'comment' : 'comments'}
              </span>
            </span>
          </div>

          <div className="flex sm:hidden items-center gap-1 text-xs font-semibold text-[#FF5A66]">
            <span>See all</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </div>
        </div>
      </div>
    </div>
  );
};
