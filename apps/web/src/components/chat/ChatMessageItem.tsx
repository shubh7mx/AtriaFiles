import React, {
  useState,
  useRef,
  useCallback,
  useMemo,
  memo,
} from 'react';
import {
  Reply,
  Smile,
  Copy,
  Check,
  Flag,
} from 'lucide-react';
import { Avatar } from '../ui/Avatar';
import { UserLink } from '../profile/UserLink';
import { SmartFloating } from '../ui/SmartFloating';
import {
  type ChatMessageDto,
  type AllowedEmoji,
} from '@atrifiles/shared';

export type ReactionType = 'heart' | 'fire' | 'laugh' | 'eyes' | 'clap' | 'skull';

export const EMOJI_MAP: Record<ReactionType, string> = {
  heart: '❤️',
  fire: '🔥',
  laugh: '😂',
  eyes: '👀',
  clap: '👏',
  skull: '💀',
};

export const QUICK_REACTION_EMOJIS: ReactionType[] = ['heart', 'fire', 'laugh', 'eyes', 'clap', 'skull'];

function formatTime(iso: string) {
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export interface ChatMessageItemProps {
  message: ChatMessageDto;
  isMine: boolean;
  isFirstInGroup: boolean;
  isHighlighted?: boolean;
  isNew?: boolean;
  onReply: (message: ChatMessageDto) => void;
  onToggleReaction: (messageId: string, emoji: AllowedEmoji) => void;
  onJumpToMessage: (messageId: string) => void;
  onReportMessage: (message: ChatMessageDto) => void;
  onOpenMobileActions: (message: ChatMessageDto) => void;
}

export const ChatMessageItem = memo(function ChatMessageItem({
  message,
  isMine,
  isFirstInGroup,
  isHighlighted,
  isNew,
  onReply,
  onToggleReaction,
  onJumpToMessage,
  onReportMessage,
  onOpenMobileActions,
}: ChatMessageItemProps) {
  const [isHovered, setIsHovered] = useState(false);
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  // Swipe-to-reply state & refs
  const [swipeOffset, setSwipeOffset] = useState(0);
  const [isTransitioning, setIsTransitioning] = useState(false);

  const touchStartRef = useRef<{ x: number; y: number; time: number } | null>(null);
  const isSwipingRef = useRef(false);
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bubbleRef = useRef<HTMLDivElement>(null);

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(message.body);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }, [message.body]);

  // Touch Handlers for Mobile Gestures (Swipe-to-reply & Long-press menu)
  const handleTouchStart = (e: React.TouchEvent) => {
    const target = e.target as HTMLElement;
    // Don't intercept interactive elements
    if (target.closest('button, a, input, textarea, [data-no-swipe]')) {
      return;
    }

    const touch = e.touches[0];
    if (!touch) return;

    touchStartRef.current = {
      x: touch.clientX,
      y: touch.clientY,
      time: Date.now(),
    };
    isSwipingRef.current = false;
    setIsTransitioning(false);

    // Start long-press timer (380ms)
    if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
    longPressTimerRef.current = setTimeout(() => {
      // Confirm no active text selection
      const sel = window.getSelection()?.toString();
      if (!sel && !isSwipingRef.current) {
        if (navigator.vibrate) navigator.vibrate(20);
        onOpenMobileActions(message);
      }
    }, 380);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!touchStartRef.current) return;
    const touch = e.touches[0];
    if (!touch) return;

    const dx = touch.clientX - touchStartRef.current.x;
    const dy = touch.clientY - touchStartRef.current.y;

    // If moved more than 8px, cancel long-press
    if (Math.hypot(dx, dy) > 8 && longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }

    // Check if vertical scrolling dominates
    if (!isSwipingRef.current && Math.abs(dy) > Math.abs(dx)) {
      return;
    }

    // Direction check:
    // Incoming: swipe left-to-right (dx > 0)
    // Self: swipe right-to-left (dx < 0)
    const isValidDirection = isMine ? dx < -10 : dx > 10;

    if (isValidDirection && Math.abs(dx) > Math.abs(dy) + 6) {
      isSwipingRef.current = true;
      // Damped curve formula
      const rawDistance = Math.abs(dx);
      const dampedDistance = (rawDistance * 160) / (160 + rawDistance);
      setSwipeOffset(isMine ? -dampedDistance : dampedDistance);
    }
  };

  const handleTouchEnd = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }

    if (isSwipingRef.current) {
      const distance = Math.abs(swipeOffset);
      const thresholdReached = distance >= 45; // ~65px raw drag

      if (thresholdReached) {
        if (navigator.vibrate) navigator.vibrate(15);
        onReply(message);
      }

      // Smooth snap back
      setIsTransitioning(true);
      setSwipeOffset(0);
      setTimeout(() => {
        setIsTransitioning(false);
        isSwipingRef.current = false;
      }, 250);
    }

    touchStartRef.current = null;
  };

  const handleTouchCancel = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    setIsTransitioning(true);
    setSwipeOffset(0);
    setTimeout(() => {
      setIsTransitioning(false);
      isSwipingRef.current = false;
    }, 250);
    touchStartRef.current = null;
  };

  // Desktop Right-Click Context Menu
  const handleContextMenu = (e: React.MouseEvent) => {
    const sel = window.getSelection()?.toString().trim();
    if (sel && sel.length > 0) {
      // Natural text selection, allow browser default
      return;
    }
    e.preventDefault();
    onOpenMobileActions(message);
  };

  // Group reaction entries safely handling both number and object formats and emoji keys
  const reactionsList = useMemo(() => {
    if (!message.reactions || typeof message.reactions !== 'object') return [];

    return Object.entries(message.reactions)
      .map(([rawEmoji, value]) => {
        let count = 0;
        let reacted = false;

        if (typeof value === 'number') {
          count = value;
        } else if (value && typeof value === 'object') {
          count = Number((value as any).count) || 0;
          reacted = Boolean((value as any).reacted);
        }

        if (count <= 0) return null;

        const emojiKey = (
          rawEmoji in EMOJI_MAP
            ? rawEmoji
            : Object.keys(EMOJI_MAP).find((k) => EMOJI_MAP[k as ReactionType] === rawEmoji) || 'heart'
        ) as ReactionType;

        const displayEmoji = EMOJI_MAP[emojiKey] || rawEmoji;

        return {
          key: rawEmoji,
          emojiKey,
          displayEmoji,
          count,
          reacted,
        };
      })
      .filter((r): r is NonNullable<typeof r> => r !== null && r.count > 0);
  }, [message.reactions]);

  const swipeProgress = Math.min(1, Math.abs(swipeOffset) / 45);
  const isSwipeTriggerReady = Math.abs(swipeOffset) >= 45;

  return (
    <div
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => {
        setIsHovered(false);
        setIsPickerOpen(false);
      }}
      className={`group relative w-full px-2 sm:px-4 py-0.5 select-text transition-colors duration-200 ${
        isMine ? 'flex flex-col items-end' : 'flex flex-col items-start'
      } ${isFirstInGroup ? 'mt-3.5 sm:mt-4' : 'mt-1'} ${
        isHighlighted ? 'bg-[#FF3B47]/15 ring-1 ring-[#FF3B47]/40 rounded-xl transition-all duration-300' : ''
      }`}
    >
      {/* Desktop Floating Action Bar on Hover */}
      {(isHovered || isPickerOpen) && (
        <div
          data-no-swipe="true"
          className={`hidden sm:flex absolute -top-3.5 z-30 items-center gap-0.5 p-1 rounded-xl bg-[#121218]/95 border border-white/20 shadow-2xl backdrop-blur-xl animate-in fade-in zoom-in-95 duration-150 ${
            isMine ? 'right-4' : 'left-12 sm:left-14'
          }`}
        >
          {/* Reaction Picker Button */}
          <SmartFloating
            isOpen={isPickerOpen}
            onOpenChange={setIsPickerOpen}
            trigger={
              <button
                type="button"
                aria-label="Add reaction"
                onClick={() => setIsPickerOpen(!isPickerOpen)}
                className="p-1.5 text-[#8E8E9A] hover:text-white rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
              >
                <Smile className="w-3.5 h-3.5" />
              </button>
            }
          >
            <div className="flex items-center gap-1 p-1.5 rounded-2xl bg-[#0D0D14]/98 border border-white/20 shadow-2xl backdrop-blur-2xl animate-in zoom-in-95 duration-100">
              {QUICK_REACTION_EMOJIS.map((emojiKey) => {
                const isCurrentReacted = message.reactions?.[emojiKey]?.reacted;
                return (
                  <button
                    key={emojiKey}
                    type="button"
                    onClick={() => {
                      onToggleReaction(message.id, emojiKey);
                      setIsPickerOpen(false);
                    }}
                    className={`p-2 hover:bg-white/15 rounded-xl transition-transform hover:scale-125 text-base cursor-pointer ${
                      isCurrentReacted ? 'bg-[#FF3B47]/20 ring-1 ring-[#FF3B47]/50' : ''
                    }`}
                  >
                    {EMOJI_MAP[emojiKey]}
                  </button>
                );
              })}
            </div>
          </SmartFloating>

          {/* Reply Button */}
          <button
            type="button"
            aria-label="Reply to message"
            onClick={() => onReply(message)}
            className="p-1.5 text-[#8E8E9A] hover:text-white rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
          >
            <Reply className="w-3.5 h-3.5" />
          </button>

          {/* Copy Button */}
          <button
            type="button"
            aria-label="Copy message text"
            onClick={handleCopy}
            className="p-1.5 text-[#8E8E9A] hover:text-white rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-[#30D158]" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
          </button>

          {/* Report Button */}
          <button
            type="button"
            aria-label="Report message"
            onClick={() => onReportMessage(message)}
            className="p-1.5 text-[#8E8E9A] hover:text-[#FF3B47] rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
          >
            <Flag className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Message Row with Swipe Container */}
      <div
        className={`relative flex items-start gap-2.5 max-w-[88%] sm:max-w-[75%] lg:max-w-[560px] ${
          isMine ? 'flex-row-reverse ml-auto' : 'flex-row'
        } ${isNew ? 'animate-in fade-in slide-in-from-bottom-1 duration-200' : ''}`}
      >
        {/* Swipe-to-reply Backplate Indicator */}
        {swipeOffset !== 0 && (
          <div
            className={`absolute top-1/2 -translate-y-1/2 z-0 flex items-center justify-center w-8 h-8 rounded-full transition-colors ${
              isMine ? 'right-full mr-2' : 'left-full ml-2'
            } ${isSwipeTriggerReady ? 'bg-[#FF3B47] text-white shadow-[0_0_12px_rgba(255,59,71,0.6)]' : 'bg-white/10 text-white/60'}`}
            style={{
              opacity: swipeProgress,
              transform: `translateY(-50%) scale(${0.6 + swipeProgress * 0.4})`,
            }}
          >
            <Reply className={`w-4 h-4 ${isMine ? 'scale-x-[-1]' : ''}`} />
          </div>
        )}

        {/* Sender Avatar (Only on first of group for incoming messages) */}
        {!isMine && (
          <div className="w-8 shrink-0 select-none">
            {isFirstInGroup ? (
              <UserLink handle={message.authorHandle}>
                <Avatar name={message.authorHandle} size="sm" className="w-8 h-8 mt-0.5 shadow-sm" />
              </UserLink>
            ) : (
              <div className="w-8" />
            )}
          </div>
        )}

        {/* Message Content Container */}
        <div
          ref={bubbleRef}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onTouchCancel={handleTouchCancel}
          onContextMenu={handleContextMenu}
          style={{
            transform: `translateX(${swipeOffset}px)`,
            transition: isTransitioning ? 'transform 250ms cubic-bezier(0.2, 0.9, 0.3, 1)' : 'none',
          }}
          className={`flex flex-col ${isMine ? 'items-end' : 'items-start'} min-w-0 max-w-full`}
        >
          {/* Sender Header on First in Group */}
          {!isMine && isFirstInGroup && (
            <div className="flex items-center gap-2 mb-1 px-1 text-xs select-none">
              <UserLink handle={message.authorHandle}>
                <span className="font-semibold text-white/90 hover:text-white hover:underline cursor-pointer">
                  @{message.authorHandle}
                </span>
              </UserLink>
              <span className="text-[10px] font-mono text-[#8E8E9A]">
                {formatTime(message.createdAt)}
              </span>
            </div>
          )}

          {/* Bubble */}
          <div
            className={`select-text transition-all ${
              isMine
                ? 'glass-bubble-self text-white/95 rounded-2xl'
                : 'glass-bubble-incoming text-white/95 rounded-2xl'
            } ${
              isFirstInGroup
                ? isMine
                  ? 'rounded-tr-md'
                  : 'rounded-tl-md'
                : isMine
                  ? 'rounded-tr-sm'
                  : 'rounded-tl-sm'
            } px-3.5 py-2.5 shadow-md w-fit max-w-full`}
          >
            {/* Quoted Reply Preview */}
            {message.replyTo && (
              <button
                type="button"
                data-no-swipe="true"
                onClick={(e) => {
                  e.stopPropagation();
                  onJumpToMessage(message.replyTo!.id);
                }}
                className="glass-quote w-full text-left mb-2 px-2.5 py-1.5 rounded-xl text-xs flex items-start gap-2 transition-all cursor-pointer hover:bg-white/[0.08]"
              >
                <Reply className="w-3 h-3 text-[#FF3B47] shrink-0 mt-0.5" />
                <div className="truncate min-w-0 flex-1">
                  <span className="font-semibold block text-[11px] text-white/90">
                    @{message.replyTo.authorHandle}
                  </span>
                  <p className="text-[11px] text-white/70 truncate line-clamp-1">
                    {message.replyTo.body}
                  </p>
                </div>
              </button>
            )}

            {/* Media Image / GIF or Text Body */}
            {message.body.startsWith('http') &&
            (message.body.includes('giphy.com') ||
              message.body.includes('tenor.com') ||
              message.body.endsWith('.gif') ||
              message.body.endsWith('.png') ||
              message.body.endsWith('.jpg') ||
              message.body.endsWith('.webp')) ? (
              <div>
                <div className="rounded-xl overflow-hidden my-1 max-w-[280px] sm:max-w-[340px] bg-black/40 border border-white/10">
                  <img
                    src={message.body}
                    alt="Chat media"
                    loading="lazy"
                    className="w-full h-auto object-cover rounded-xl max-h-64"
                  />
                </div>
                <div className="flex items-center justify-end gap-1 mt-1 text-[11px] font-mono text-white/60 select-none">
                  <span>{formatTime(message.createdAt)}</span>
                  {isMine && <span className="text-[#FF5A66] font-bold text-[10px] ml-0.5">✓</span>}
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <p className="text-[13px] sm:text-[14px] leading-relaxed break-words [overflow-wrap:anywhere] font-sans whitespace-pre-wrap select-text text-white/95">
                  {message.body}
                </p>
                <div className="inline-flex items-center gap-1 text-[11px] font-mono text-white/60 select-none ml-auto shrink-0 self-end">
                  <span>{formatTime(message.createdAt)}</span>
                  {isMine && <span className="text-[#FF5A66] font-bold text-[10px] ml-0.5">✓</span>}
                </div>
              </div>
            )}
          </div>

          {/* Reaction Pills visually attached beneath the bubble */}
          {reactionsList.length > 0 && (
            <div
              data-no-swipe="true"
              className={`flex flex-wrap items-center gap-1.5 mt-1.5 z-10 select-none ${
                isMine ? 'justify-end pr-1' : 'justify-start pl-1'
              }`}
            >
              {reactionsList.map(({ key, emojiKey, displayEmoji, count, reacted }) => (
                <button
                  key={key}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleReaction(message.id, emojiKey as AllowedEmoji);
                  }}
                  className={`px-2.5 py-1 rounded-full text-xs flex items-center gap-1.5 transition-all cursor-pointer active:scale-95 ${
                    reacted
                      ? 'glass-reaction-active text-white font-semibold'
                      : 'glass-reaction text-white/90'
                  }`}
                >
                  <span className="text-xs leading-none">{displayEmoji}</span>
                  <span className="font-mono text-[11px] font-semibold leading-none">{count}</span>
                </button>
              ))}

              {/* Quick Add Reaction Button */}
              <button
                type="button"
                aria-label="Add reaction"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenMobileActions(message);
                }}
                className="glass-reaction p-1.5 rounded-full text-white/70 hover:text-white flex items-center justify-center cursor-pointer active:scale-90"
              >
                <Smile className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
});
