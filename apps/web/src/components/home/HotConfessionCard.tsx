import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Flame, MessageSquare } from 'lucide-react';
import { type ConfessionDto } from '@atrifiles/shared';

export interface HotConfessionCardProps {
  confession: ConfessionDto | null | undefined;
  isLoading?: boolean;
}

function formatTimeAgo(iso: string): string {
  try {
    const diffMs = Date.now() - new Date(iso).getTime();
    const mins = Math.floor(diffMs / 60_000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    return `${days}d ago`;
  } catch {
    return 'Recently';
  }
}

export const HotConfessionCard: React.FC<HotConfessionCardProps> = ({
  confession,
  isLoading = false,
}) => {
  // 1. Loading Skeleton State
  if (isLoading) {
    return (
      <div className="hot-card-container w-full">
        <div className="hot-card-aura-1" />
        <div className="hot-card-aura-2" />
        <div className="hot-confession-card p-4 sm:p-5 text-left select-none animate-pulse">
          <div className="flex items-center gap-2 mb-3">
            <div className="w-24 h-5 rounded-full bg-white/10" />
            <div className="w-16 h-4 rounded bg-white/5" />
          </div>
          <div className="w-full h-10 rounded bg-white/5 mb-3" />
          <div className="flex items-center gap-3">
            <div className="w-16 h-4 rounded bg-white/10" />
            <div className="w-16 h-4 rounded bg-white/10" />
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
        <Link
          to="/confessions"
          className="hot-confession-card group block p-4 sm:p-5 text-left select-none transition-all cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold uppercase tracking-wider bg-[#FF3B47]/15 border border-[#FF3B47]/30 text-[#FF5A66] shadow-[0_0_12px_rgba(255,59,71,0.25)]">
                <Flame className="w-3.5 h-3.5 text-[#FF5A66] animate-pulse" />
                <span>HOT RIGHT NOW</span>
              </span>
            </div>
          </div>
          <p className="text-sm sm:text-base font-semibold text-white/90 mb-2">
            No confession is trending yet.
          </p>
          <p className="text-xs text-[#8E8E9A] mb-3">
            Be the first operative to break the silence and spark campus talk.
          </p>
          <div className="flex items-center gap-1 text-xs font-semibold text-[#FF5A66] group-hover:text-white transition-colors">
            <span>Confess Anonymously</span>
            <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
          </div>
        </Link>
      </div>
    );
  }

  // 3. Active Hot Confession Card
  const totalUpvotes = Math.max(0, confession.score ?? confession.upvotes ?? 0);
  const commentCount = confession.commentCount ?? 0;

  return (
    <div className="hot-card-container w-full">
      {/* Organic Living Fiery Ambient Heat Layers */}
      <div className="hot-card-aura-1" />
      <div className="hot-card-aura-2" />

      <Link
        to="/confessions"
        className="hot-confession-card group block p-4 sm:p-5 text-left select-none transition-all cursor-pointer"
      >
        {/* Header Badge Row */}
        <div className="flex items-center justify-between gap-3 mb-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold uppercase tracking-wider bg-[#FF3B47]/15 border border-[#FF3B47]/30 text-[#FF5A66] shadow-[0_0_12px_rgba(255,59,71,0.25)]">
              <Flame className="w-3.5 h-3.5 text-[#FF5A66] animate-bounce [animation-duration:2.5s]" />
              <span>HOT RIGHT NOW</span>
            </span>

            {confession.forLabel ? (
              <span className="text-[11px] font-mono px-2.5 py-0.5 rounded-full bg-white/[0.06] border border-white/10 text-white/80 truncate max-w-[200px] sm:max-w-xs">
                {confession.forLabel}
              </span>
            ) : (
              <span className="text-[11px] font-mono text-[#8E8E9A]">
                @Anonymous · {formatTimeAgo(confession.createdAt)}
              </span>
            )}
          </div>

          <div className="hidden sm:flex items-center gap-1 text-xs font-semibold text-[#FF5A66] group-hover:text-white transition-colors">
            <span className="text-[11px] font-mono">View topic</span>
            <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
          </div>
        </div>

        {/* Main Confession Topic Body */}
        <p className="text-sm sm:text-base md:text-[17px] font-medium text-white/95 leading-snug break-words [overflow-wrap:anywhere] line-clamp-2 mb-3">
          "{confession.body}"
        </p>

        {/* Footer Engagement Metadata Line */}
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/[0.06]">
          <div className="flex items-center gap-3 text-xs font-mono text-white/80">
            <span className="inline-flex items-center gap-1 text-[#FF5A66] font-semibold">
              <Flame className="w-3.5 h-3.5" />
              <span>{totalUpvotes}</span>
              <span className="text-[#8E8E9A] text-[10px] hidden sm:inline ml-0.5">upvotes</span>
            </span>

            <span className="inline-flex items-center gap-1 text-white/70">
              <MessageSquare className="w-3.5 h-3.5 text-[#8E8E9A]" />
              <span>{commentCount}</span>
              <span className="text-[#8E8E9A] text-[10px] hidden sm:inline ml-0.5">replies</span>
            </span>

            {confession.category && (
              <span className="text-[10px] text-[#8E8E9A] uppercase px-1.5 py-0.5 rounded bg-white/[0.04] border border-white/5 hidden xs:inline">
                #{confession.category}
              </span>
            )}
          </div>

          <div className="flex sm:hidden items-center gap-1 text-xs font-semibold text-[#FF5A66]">
            <span className="text-[11px]">View</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </div>
        </div>
      </Link>
    </div>
  );
};
