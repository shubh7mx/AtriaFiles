import React, { useState, useEffect, useRef, memo } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useVirtualizer } from '@tanstack/react-virtual';
import { useQuery } from '@tanstack/react-query';
import {
  Send,
  CornerDownLeft,
  ChevronDown,
  Smile,
  X,
  ShieldAlert,
  Sparkles,
  WifiOff,
  Reply,
  RotateCcw,
  ArrowLeft,
  Info,
  CheckCheck,
  Clock,
  MessageSquare,
} from 'lucide-react';
import {
  Avatar,
  Spinner,
  SheetModal,
  Button,
} from '../ui';
import { GifPicker } from './GifPicker';
import { UserLink } from '../profile/UserLink';
import { useActionModals } from '../modals/ActionModalProvider';
import { useRoomSocket, type OptimisticChatMessage } from '../../lib/useRoomSocket';
import { type AllowedEmoji, ALLOWED_EMOJIS, type RoomSummaryDto } from '@atrifiles/shared';

const EMOJI_MAP: Record<AllowedEmoji, string> = {
  heart: '❤️',
  fire: '🔥',
  laugh: '😂',
  eyes: '👀',
  clap: '👏',
  skull: '💀',
};

const EMOJI_NAMES: Record<AllowedEmoji, string> = {
  heart: 'Heart',
  fire: 'Fire',
  laugh: 'Laugh',
  eyes: 'Eyes',
  clap: 'Clap',
  skull: 'Skull',
};

function formatMessageTime(dateStr: string): string {
  const d = new Date(dateStr);
  return d.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}

// Date label helper ("Today", "Yesterday", or "Oct 24")
function getDateSeparatorLabel(dateStr: string): string {
  const date = new Date(dateStr);
  const now = new Date();
  const isToday =
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear();
  if (isToday) return 'Today';

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    date.getDate() === yesterday.getDate() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getFullYear() === yesterday.getFullYear();
  if (isYesterday) return 'Yesterday';

  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

// ---------------------------------------------------------------------------
// Magnifying Reaction Picker Pill (Desktop hover + Mobile long-press)
// ---------------------------------------------------------------------------
interface ReactionPickerPillProps {
  onSelect: (emoji: AllowedEmoji) => void;
  onClose: () => void;
}

const ReactionPickerPill = memo(function ReactionPickerPill({
  onSelect,
  onClose,
}: ReactionPickerPillProps) {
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
      className="absolute -top-10 z-40 flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#0D0D12] border border-white/20 shadow-[0_8px_28px_rgba(0,0,0,0.85),0_0_16px_rgba(229,32,47,0.15)] animate-in fade-in zoom-in-95 duration-100"
    >
      {ALLOWED_EMOJIS.map((emoji) => {
        const isHovered = hoveredEmoji === emoji;
        return (
          <button
            key={emoji}
            type="button"
            aria-label={`React with ${EMOJI_NAMES[emoji]}`}
            title={EMOJI_NAMES[emoji]}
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
            {EMOJI_MAP[emoji]}
          </button>
        );
      })}
    </div>
  );
});

// ---------------------------------------------------------------------------
// Precision WhatsApp / Discord-Style Message Row
// ---------------------------------------------------------------------------
interface MessageRowProps {
  msg: OptimisticChatMessage;
  isFirstInGroup: boolean;
  isLastInGroup: boolean;
  showDateSeparator: boolean;
  dateLabel: string;
  showEmojiPicker: boolean;
  isFlashed: boolean;
  onToggleEmojiPicker: (id: string) => void;
  onReply: (target: { id: string; authorHandle: string; body: string }) => void;
  onReport: (msg: OptimisticChatMessage) => void;
  onReact: (id: string, emoji: AllowedEmoji) => void;
  onRetry: (msg: OptimisticChatMessage) => void;
  onJumpToMessage: (id: string) => void;
}

const MessageRow = memo(function MessageRow({
  msg,
  isFirstInGroup,
  isLastInGroup,
  showDateSeparator,
  dateLabel,
  showEmojiPicker,
  isFlashed,
  onToggleEmojiPicker,
  onReply,
  onReport,
  onReact,
  onRetry,
  onJumpToMessage,
}: MessageRowProps) {
  const isMine = Boolean(msg.mine);
  const [swipeOffset, setSwipeOffset] = useState(0);
  const touchStartXRef = useRef<number | null>(null);
  const longPressTimerRef = useRef<number | null>(null);

  // Swipe-to-reply gesture handling
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
    longPressTimerRef.current = window.setTimeout(() => {
      onToggleEmojiPicker(msg.id);
    }, 350);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (touchStartXRef.current === null) return;
    const currentX = e.touches[0]?.clientX ?? 0;
    const diff = currentX - touchStartXRef.current;

    // Only allow swipe right for reply (max 60px)
    if (diff > 10) {
      if (longPressTimerRef.current) {
        clearTimeout(longPressTimerRef.current);
        longPressTimerRef.current = null;
      }
      setSwipeOffset(Math.min(60, diff));
    }
  };

  const handleTouchEnd = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    if (swipeOffset >= 40) {
      onReply({
        id: msg.id,
        authorHandle: msg.authorHandle,
        body: msg.body,
      });
    }
    setSwipeOffset(0);
    touchStartXRef.current = null;
  };

  // Check if real, valid parent reply exists (pointing to different message)
  const hasValidReply =
    Boolean(msg.replyTo) &&
    Boolean(msg.replyTo?.id) &&
    Boolean(msg.replyTo?.body?.trim()) &&
    msg.replyTo?.id !== msg.id &&
    msg.replyTo?.id !== msg.tempId;

  // Joined corners for grouping:
  // Other's messages (left):
  //  - Single message: rounded-2xl rounded-tl
  //  - First of group: rounded-2xl rounded-tl rounded-bl-md
  //  - Middle of group: rounded-2xl rounded-tl-md rounded-bl-md
  //  - Last of group: rounded-2xl rounded-tl-md rounded-bl
  let bubbleRadiusClass = '';
  if (isMine) {
    if (isFirstInGroup && isLastInGroup) {
      bubbleRadiusClass = 'rounded-2xl rounded-tr';
    } else if (isFirstInGroup) {
      bubbleRadiusClass = 'rounded-2xl rounded-tr rounded-br-md';
    } else if (isLastInGroup) {
      bubbleRadiusClass = 'rounded-2xl rounded-tr-md rounded-br';
    } else {
      bubbleRadiusClass = 'rounded-2xl rounded-tr-md rounded-br-md';
    }
  } else {
    if (isFirstInGroup && isLastInGroup) {
      bubbleRadiusClass = 'rounded-2xl rounded-tl';
    } else if (isFirstInGroup) {
      bubbleRadiusClass = 'rounded-2xl rounded-tl rounded-bl-md';
    } else if (isLastInGroup) {
      bubbleRadiusClass = 'rounded-2xl rounded-tl-md rounded-bl';
    } else {
      bubbleRadiusClass = 'rounded-2xl rounded-tl-md rounded-bl-md';
    }
  }

  return (
    <div className="w-full flex flex-col items-center">
      {/* Centered Date Separator Pill */}
      {showDateSeparator && (
        <div className="my-3 select-none flex items-center justify-center">
          <span className="px-2.5 py-0.5 rounded-full bg-[#121218]/90 border border-white/10 text-xs font-mono text-[#8E8E9A] shadow-sm">
            {dateLabel}
          </span>
        </div>
      )}

      {/* Message Row Container */}
      <div
        id={`msg-${msg.id}`}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
        className={`w-full flex items-end gap-2 group relative select-text transition-all duration-150 ${
          isMine ? 'justify-end' : 'justify-start'
        } ${isFirstInGroup ? 'mt-2' : 'mt-0.5'} ${
          isFlashed ? 'bg-[#E5202F]/20 rounded-xl transition-colors duration-500' : ''
        }`}
        style={{
          transform: swipeOffset > 0 ? `translateX(${swipeOffset}px)` : undefined,
        }}
      >
        {/* Swipe Reply Icon Indicator (Mobile) */}
        {swipeOffset > 15 && (
          <div
            className="absolute -left-6 top-1/2 -translate-y-1/2 p-1.5 rounded-full bg-[#E5202F] text-white transition-opacity"
            style={{ opacity: swipeOffset / 40 }}
          >
            <Reply className="w-3.5 h-3.5" />
          </div>
        )}

        {/* Other Person's Avatar (28px on left, aligned with last bubble of group) */}
        {!isMine && (
          <div className="w-7 h-7 shrink-0 flex items-end justify-center">
            {isLastInGroup ? (
              <UserLink handle={msg.authorHandle}>
                <Avatar name={msg.authorHandle} size="sm" className="w-7 h-7" />
              </UserLink>
            ) : (
              <div className="w-7 h-7" />
            )}
          </div>
        )}

        {/* Message Bubble Container with Author Handle */}
        <div className="max-w-xl flex flex-col relative group/bubble">
          {/* Author Handle on First Bubble of Group Only */}
          {!isMine && isFirstInGroup && (
            <div className="text-xs font-semibold text-white/90 font-sans mb-1 px-1">
              <UserLink handle={msg.authorHandle}>
                @{msg.authorHandle}
              </UserLink>
            </div>
          )}

          {/* Bubble */}
          <div
            className={`py-2 px-3 text-xs sm:text-sm leading-normal font-sans relative transition-all ${bubbleRadiusClass} ${
              isMine
                ? 'bg-[#E5202F]/18 border border-[#E5202F]/45 text-white shadow-[0_2px_10px_rgba(229,32,47,0.08)]'
                : 'bg-[#12121A]/90 border border-white/10 text-[#ECECF1] shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_2px_8px_rgba(0,0,0,0.4)]'
            } ${msg.failed ? 'border-red-500/60 bg-red-950/30' : ''}`}
          >
            {/* Slim Reply Quote Preview (ONLY when message is reply) */}
            {hasValidReply && msg.replyTo && (
              <button
                type="button"
                aria-label={`Jump to replied message by ${msg.replyTo.authorHandle}`}
                onClick={() => onJumpToMessage(msg.replyTo!.id)}
                className="text-left mb-1.5 px-2 py-0.5 rounded bg-black/30 border-l-2 border-[#E5202F] hover:bg-black/50 transition-colors text-xs font-sans truncate w-full flex items-center gap-1.5"
              >
                <span className="font-semibold text-white/90 text-xs shrink-0">
                  @{msg.replyTo.authorHandle}:
                </span>
                <span className="text-[#8E8E9A] text-xs truncate">
                  {msg.replyTo.body}
                </span>
              </button>
            )}

            {/* Message Body & Inline Time */}
            {/(giphy\.com|media\.giphy\.com|\.(gif|png|jpe?g|webp))/i.test(msg.body.trim()) ? (
              <div className="my-1 rounded-xl overflow-hidden max-w-sm max-h-72 border border-white/10 bg-black/40">
                <img
                  src={msg.body.trim()}
                  alt="Embedded Media"
                  loading="lazy"
                  className="w-full h-auto max-h-72 object-contain rounded-xl"
                  onError={(e) => {
                    // Fallback to text link if image load fails
                    (e.target as HTMLElement).style.display = 'none';
                  }}
                />
              </div>
            ) : (
              <span className="break-words whitespace-pre-wrap">{msg.body}</span>
            )}

            {/* Time & Double Check Status inline at end of message */}
            <span className="inline-flex items-center gap-1 ml-2 select-none align-bottom text-xs font-mono text-[#8E8E9A] shrink-0">
              <span>{formatMessageTime(msg.createdAt)}</span>
              {isMine && (
                <span>
                  {msg.failed ? (
                    <span className="text-red-400 font-bold">!</span>
                  ) : msg.isOptimistic ? (
                    <Clock className="w-2.5 h-2.5 animate-spin" />
                  ) : (
                    <CheckCheck className="w-3.5 h-3.5 text-[#30D158] inline" />
                  )}
                </span>
              )}
            </span>

            {/* Hover Toolbar: Floats at top-right of bubble without shifting layout */}
            <div
              className="hidden md:flex absolute -top-3.5 right-1 z-30 items-center gap-0.5 px-1 py-0.5 rounded-full bg-[#0D0D12] border border-white/20 opacity-0 group-hover/bubble:opacity-100 focus-within:opacity-100 transition-opacity duration-100 shadow-lg"
            >
              <button
                type="button"
                aria-label="React"
                title="React"
                onClick={() => onToggleEmojiPicker(msg.id)}
                className="p-1 text-[#8E8E9A] hover:text-white hover:bg-white/10 rounded-full transition-colors cursor-pointer"
              >
                <Smile className="w-3 h-3" />
              </button>

              <button
                type="button"
                aria-label="Reply"
                title="Reply"
                onClick={() =>
                  onReply({
                    id: msg.id,
                    authorHandle: msg.authorHandle,
                    body: msg.body,
                  })
                }
                className="p-1 text-[#8E8E9A] hover:text-white hover:bg-white/10 rounded-full transition-colors cursor-pointer"
              >
                <Reply className="w-3 h-3" />
              </button>

              <button
                type="button"
                aria-label="Report"
                title="Report message"
                onClick={() => onReport(msg)}
                className="p-1 text-[#8E8E9A] hover:text-[#FF5A66] hover:bg-[#E5202F]/15 rounded-full transition-colors cursor-pointer"
              >
                <ShieldAlert className="w-3 h-3" />
              </button>
            </div>

            {/* Reaction Pill Popup */}
            {showEmojiPicker && (
              <div className={isMine ? 'right-0' : 'left-0'}>
                <ReactionPickerPill
                  onSelect={(emoji) => {
                    onReact(msg.id, emoji);
                    onToggleEmojiPicker(msg.id);
                  }}
                  onClose={() => onToggleEmojiPicker(msg.id)}
                />
              </div>
            )}
          </div>

          {/* Active Reaction Chips Under Bubble */}
          {msg.reactions && Object.values(msg.reactions).some((r) => r.count > 0) && (
            <div className={`flex flex-wrap gap-1 mt-1 px-1 ${isMine ? 'justify-end' : 'justify-start'}`}>
              {ALLOWED_EMOJIS.map((emoji) => {
                const r = msg.reactions[emoji];
                if (!r || r.count === 0) return null;
                return (
                  <button
                    key={emoji}
                    type="button"
                    aria-label={`React with ${EMOJI_NAMES[emoji]}, count ${r.count}`}
                    onClick={() => onReact(msg.id, emoji)}
                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-xs font-mono border transition-transform hover:scale-105 ${
                      r.reacted
                        ? 'bg-[#E5202F]/20 border-[#E5202F] text-white shadow-[0_0_8px_rgba(229,32,47,0.3)]'
                        : 'bg-[#12121A] border-white/10 text-[#8E8E9A]'
                    }`}
                  >
                    <span>{EMOJI_MAP[emoji]}</span>
                    <span>{r.count}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Failed Retry CTA */}
          {msg.failed && (
            <div className="flex items-center gap-2 pt-1 text-xs font-mono text-[#FF5A66] px-1">
              <span>Failed to send.</span>
              <button
                type="button"
                onClick={() => onRetry(msg)}
                className="inline-flex items-center gap-1 underline font-bold text-white hover:text-red-200 cursor-pointer"
              >
                <RotateCcw className="w-2.5 h-2.5" />
                <span>Retry</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
});

// ---------------------------------------------------------------------------
// Main Chat View Component (Max 720px Column, Center, Self-Explanatory)
// ---------------------------------------------------------------------------
interface ChatViewProps {
  roomSlug: string;
}

export const ChatView: React.FC<ChatViewProps> = ({ roomSlug: currentSlug }) => {
  const navigate = useNavigate();
  const { openReportSheet } = useActionModals();
  const [activeEmojiPickerMsgId, setActiveEmojiPickerMsgId] = useState<string | null>(null);
  const [replyTarget, setReplyTarget] = useState<{
    id: string;
    authorHandle: string;
    body: string;
  } | null>(null);
  const [inputText, setInputText] = useState('');
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const [isEmojiMenuOpen, setIsEmojiMenuOpen] = useState(false);
  const [isInfoSheetOpen, setIsInfoSheetOpen] = useState(false);
  const [flashedMessageId, setFlashedMessageId] = useState<string | null>(null);

  // Platform-aware hint text (matchMedia hover: none)
  const [hintText, setHintText] = useState('Hover message to react or reply');

  // First-run contextual hint (dismissible, remembered in localStorage)
  const [showHint, setShowHint] = useState(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('atria_hint_chat_seen') !== 'true';
  });

  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia) {
      const isTouch = window.matchMedia('(hover: none)').matches;
      setHintText(
        isTouch
          ? 'Press and hold message to react or reply'
          : 'Hover message to react or reply',
      );
    }
  }, []);

  const dismissHint = () => {
    setShowHint(false);
    localStorage.setItem('atria_hint_chat_seen', 'true');
  };

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [viewportBottomOffset, setViewportBottomOffset] = useState(0);
  const [isGifPickerOpen, setIsGifPickerOpen] = useState(false);

  // Fetch Room Metadata
  const { data: roomInfo, isError: isRoomError } = useQuery<RoomSummaryDto>({
    queryKey: ['room', currentSlug],
    queryFn: async () => {
      const res = await fetch(`/api/rooms/${currentSlug}`, { credentials: 'include' });
      if (!res.ok) throw new Error('Room not found');
      const data = await res.json();
      return data.room;
    },
    staleTime: 60_000,
  });

  const roomDisplayName = roomInfo?.name || 'General Lounge';

  // visualViewport keyboard handler
  useEffect(() => {
    if (typeof window === 'undefined' || !window.visualViewport) return;

    const handleResize = () => {
      if (!window.visualViewport) return;
      const offset = window.innerHeight - window.visualViewport.height;
      setViewportBottomOffset(Math.max(0, offset));
    };

    window.visualViewport.addEventListener('resize', handleResize);
    window.visualViewport.addEventListener('scroll', handleResize);

    return () => {
      window.visualViewport?.removeEventListener('resize', handleResize);
      window.visualViewport?.removeEventListener('scroll', handleResize);
    };
  }, []);

  // WebSocket Hook
  const {
    messages,
    isConnected,
    typingState,
    sendMessage,
    retryMessage,
    toggleReaction,
    setMessages,
    emitTyping,
    emitTypingStop,
  } = useRoomSocket({ roomSlug: currentSlug });

  // Fetch initial room message history via REST
  const { isLoading: isHistoryLoading } = useQuery({
    queryKey: ['room-history', currentSlug],
    queryFn: async () => {
      const res = await fetch(`/api/rooms/${currentSlug}/messages?limit=60`, {
        credentials: 'include',
      });
      if (!res.ok) throw new Error('Failed to load history');
      const data = await res.json();
      if (data.ok && Array.isArray(data.messages)) {
        setMessages(data.messages);
      }
      return data;
    },
    staleTime: 1000 * 60 * 5,
  });

  // Virtualizer for smooth message streaming
  const rowVirtualizer = useVirtualizer({
    count: messages.length,
    getScrollElement: () => scrollContainerRef.current,
    estimateSize: () => 56,
    overscan: 10,
  });

  // Auto-scroll on initial load or new message
  useEffect(() => {
    if (!scrollContainerRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = scrollContainerRef.current;
    const isNearBottom = scrollHeight - scrollTop - clientHeight < 240 || scrollTop === 0;
    if (isNearBottom) {
      scrollContainerRef.current.scrollTo({
        top: scrollHeight,
        behavior: 'instant',
      });
    }
  }, [messages.length]);

  const handleScroll = () => {
    if (!scrollContainerRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = scrollContainerRef.current;
    setShowScrollBottom(scrollHeight - scrollTop - clientHeight > 200);
  };

  const scrollToBottom = () => {
    if (!scrollContainerRef.current) return;
    scrollContainerRef.current.scrollTo({
      top: scrollContainerRef.current.scrollHeight,
      behavior: 'smooth',
    });
  };

  // Jump to specific message and flash highlight
  const handleJumpToMessage = (id: string) => {
    const idx = messages.findIndex((m) => m.id === id);
    if (idx !== -1) {
      rowVirtualizer.scrollToIndex(idx, { align: 'center', behavior: 'smooth' });
      setFlashedMessageId(id);
      setTimeout(() => setFlashedMessageId(null), 1500);
    }
  };

  const handleSend = () => {
    if (!inputText.trim()) return;
    sendMessage(inputText.trim(), replyTarget || undefined);
    setInputText('');
    setReplyTarget(null);
    setIsEmojiMenuOpen(false);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && window.innerWidth >= 768) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleTextareaChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    setInputText(val);

    if (val.trim()) {
      emitTyping();
    } else {
      emitTypingStop();
    }

    // Auto-grow textarea up to 5 lines (~120px)
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(120, textareaRef.current.scrollHeight)}px`;
    }
  };

  const handleReport = (msg: OptimisticChatMessage) => {
    openReportSheet('message', msg.id);
  };

  const isRoomLocked = roomInfo?.isLocked;
  const isSendActive = Boolean(inputText.trim());

  if (isRoomError) {
    return (
      <div className="flex flex-col items-center justify-center flex-1 h-full w-full max-w-3xl mx-auto p-6 text-center gap-4 bg-[#07070A]">
        <div className="w-14 h-14 rounded-2xl bg-white/[0.04] border border-white/10 flex items-center justify-center text-[#8E8E9A]">
          <MessageSquare className="w-7 h-7" />
        </div>
        <div className="space-y-1">
          <h2 className="text-base sm:text-lg font-bold text-white font-sans">
            This room doesn't exist or you can't see it
          </h2>
          <p className="text-xs text-[#8E8E9A] max-w-md font-sans">
            The channel may have been archived or requires specific clearance.
          </p>
        </div>
        <div className="flex items-center gap-3 pt-2">
          <Link to="/rooms">
            <Button variant="primary" size="sm">
              Browse Rooms
            </Button>
          </Link>
          <Link to="/home">
            <Button variant="secondary" size="sm">
              Go Home
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full w-full relative text-left bg-[#07070A] overflow-hidden">
      <div className="flex flex-col flex-1 h-full w-full max-w-3xl mx-auto relative text-left bg-[#07070A] overflow-hidden min-w-0">
      {/* -------------------------------------------------------------------
          1. Sticky Chat Header (Display Name + Description + Online Count + Info)
         ------------------------------------------------------------------- */}
      <header className="sticky top-0 z-30 px-3.5 py-2.5 bg-[#07070A]/95 backdrop-blur-md border-b border-white/10 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-2.5 min-w-0">
          {/* Back Arrow (Mobile Only) */}
          <button
            type="button"
            aria-label="Back to Rooms"
            onClick={() => navigate('/rooms')}
            className="md:hidden p-1.5 -ml-1 text-[#8E8E9A] hover:text-white rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          <div className="truncate">
            <div className="flex items-center gap-2">
              <span className="font-bold text-sm text-white font-display">
                {roomDisplayName}
              </span>
              {roomInfo && roomInfo.onlineCount > 0 && (
                <span className="text-xs font-sans text-[#30D158] font-medium flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#30D158]" />
                  {roomInfo.onlineCount} online
                </span>
              )}
            </div>
            {roomInfo?.description && (
              <p className="text-xs text-[#8E8E9A] truncate font-sans">
                {roomInfo.description}
              </p>
            )}
          </div>
        </div>

        {/* Room Info Trigger */}
        <button
          type="button"
          aria-label="Room details & rules"
          onClick={() => setIsInfoSheetOpen(true)}
          className="p-2 text-[#8E8E9A] hover:text-white rounded-lg hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
        >
          <Info className="w-4 h-4 text-[#5E9EFF]" />
        </button>
      </header>

      {/* Disconnect indicator */}
      {!isConnected && (
        <div className="bg-[#E5202F]/20 border-b border-[#E5202F]/30 px-3 py-1.5 flex items-center justify-center gap-2 text-xs text-[#FF5A66] font-mono shrink-0">
          <WifiOff className="w-3.5 h-3.5" />
          <span>Reconnecting to stream...</span>
        </div>
      )}

      {/* -------------------------------------------------------------------
          2. Virtualized Messages Stream (Capped 720px, 60fps)
         ------------------------------------------------------------------- */}
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto px-3 sm:px-4 py-3 select-text custom-thin-scrollbar"
      >
        {isHistoryLoading && messages.length === 0 ? (
          <div className="flex items-center justify-center py-24">
            <Spinner size="md" />
          </div>
        ) : messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-[#E5202F]/10 border border-[#E5202F]/20 flex items-center justify-center text-[#E5202F]">
              <Sparkles className="w-6 h-6" />
            </div>
            <div className="text-sm font-semibold text-white">It's quiet in here.</div>
            <div className="text-xs text-[#8E8E9A] max-w-xs">
              Be the first student to say hi in {roomDisplayName}.
            </div>
          </div>
        ) : (
          <div
            className="w-full relative"
            style={{
              height: `${rowVirtualizer.getTotalSize()}px`,
            }}
          >
            {rowVirtualizer.getVirtualItems().map((virtualRow) => {
              const idx = virtualRow.index;
              const msg = messages[idx];
              if (!msg) return null;

              const prevMsg = idx > 0 ? messages[idx - 1] : null;
              const nextMsg = idx < messages.length - 1 ? messages[idx + 1] : null;

              // Check 5-minute grouping
              const msgTime = new Date(msg.createdAt).getTime();
              const prevTime = prevMsg ? new Date(prevMsg.createdAt).getTime() : 0;
              const isGroupedWithPrev =
                Boolean(prevMsg) &&
                prevMsg?.authorHandle === msg.authorHandle &&
                prevMsg?.mine === msg.mine &&
                msgTime - prevTime < 5 * 60 * 1000;

              const isFirstInGroup = !isGroupedWithPrev;

              // Check date separator
              const msgDate = new Date(msg.createdAt).toDateString();
              const prevDate = prevMsg ? new Date(prevMsg.createdAt).toDateString() : null;
              const showDateSeparator = prevDate !== msgDate;
              const dateLabel = getDateSeparatorLabel(msg.createdAt);

              const nextTime = nextMsg ? new Date(nextMsg.createdAt).getTime() : 0;
              const isLastInGroup =
                !nextMsg ||
                nextMsg?.authorHandle !== msg.authorHandle ||
                nextMsg?.mine !== msg.mine ||
                nextTime - msgTime >= 5 * 60 * 1000;

              return (
                <div
                  key={msg.id}
                  data-index={virtualRow.index}
                  ref={rowVirtualizer.measureElement}
                  className="absolute top-0 left-0 w-full"
                  style={{
                    transform: `translateY(${virtualRow.start}px)`,
                  }}
                >
                  <MessageRow
                    msg={msg}
                    isFirstInGroup={isFirstInGroup}
                    isLastInGroup={isLastInGroup}
                    showDateSeparator={showDateSeparator}
                    dateLabel={dateLabel}
                    showEmojiPicker={activeEmojiPickerMsgId === msg.id}
                    isFlashed={flashedMessageId === msg.id}
                    onToggleEmojiPicker={(id) =>
                      setActiveEmojiPickerMsgId((prev) => (prev === id ? null : id))
                    }
                    onReply={(target) => {
                      setReplyTarget(target);
                      textareaRef.current?.focus();
                    }}
                    onReport={handleReport}
                    onReact={(id, emoji) => toggleReaction(id, emoji)}
                    onRetry={(failedMsg) => retryMessage(failedMsg)}
                    onJumpToMessage={handleJumpToMessage}
                  />
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Jump to Latest Scroll Button */}
      {showScrollBottom && (
        <button
          type="button"
          aria-label="Jump to latest messages"
          onClick={scrollToBottom}
          className="absolute bottom-20 right-4 px-3 py-1.5 rounded-full bg-[#0D0D12]/95 border border-white/20 text-white text-xs font-mono shadow-2xl hover:bg-white/10 flex items-center gap-1.5 transition-all z-20"
        >
          <ChevronDown className="w-3.5 h-3.5" />
          <span>Latest</span>
        </button>
      )}

      {/* -------------------------------------------------------------------
          3. Inline First-Run Platform-Aware Hint Strip (Above Composer)
         ------------------------------------------------------------------- */}
      {showHint && (
        <div className="px-3.5 py-1.5 bg-[#121218] border-t border-white/10 flex items-center justify-between text-xs text-[#8E8E9A] shrink-0 select-none">
          <span className="font-sans text-xs">
            💡 <strong className="text-white">Tip:</strong> {hintText}.
          </span>
          <button
            type="button"
            aria-label="Dismiss tip"
            onClick={dismissHint}
            className="p-1 text-[#8E8E9A] hover:text-white cursor-pointer ml-2"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      )}

      {/* Reply Bar */}
      {replyTarget && (
        <div className="px-3.5 py-1.5 bg-[#121218] border-t border-white/10 flex items-center justify-between text-xs text-[#8E8E9A] font-sans shrink-0">
          <div className="flex items-center gap-2 truncate">
            <CornerDownLeft className="w-3.5 h-3.5 text-[#E5202F] shrink-0" />
            <span>Replying to <strong className="text-white font-semibold">@{replyTarget.authorHandle}</strong>:</span>
            <span className="text-[#C4C4D0] truncate italic">"{replyTarget.body}"</span>
          </div>
          <button
            type="button"
            aria-label="Cancel reply"
            onClick={() => setReplyTarget(null)}
            className="p-1 hover:text-white text-[#8E8E9A] cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* -------------------------------------------------------------------
          4. Precision Composer Pill with :focus-within Ring & Glow
         ------------------------------------------------------------------- */}
      {isRoomLocked ? (
        <div className="p-3.5 border-t border-white/10 bg-[#0D0D12] text-center text-xs text-[#8E8E9A] font-sans">
          🔒 Only administrators and campus moderators can post in {roomDisplayName}.
        </div>
      ) : (
        <>
          {/* Reserved 20px Typing Row (Zero Layout Shift) */}
          <div
            className="h-5 flex items-center px-4 text-xs font-sans text-[#8E8E9A] shrink-0 select-none overflow-hidden"
            aria-live="polite"
            aria-atomic="true"
          >
            {typingState.count > 0 && (
              <div className="flex items-center gap-1.5 animate-in fade-in duration-120">
                <span className="flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#E5202F] animate-pulse" />
                  <span className="w-1.5 h-1.5 rounded-full bg-[#E5202F] animate-pulse [animation-delay:150ms]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-[#E5202F] animate-pulse [animation-delay:300ms]" />
                </span>
                <span className="text-[11px] text-[#ECECF1]/80">
                  {typingState.count === 1
                    ? `${typingState.handles[0] || 'Someone'} is typing...`
                    : typingState.count === 2
                    ? `${typingState.handles[0]} and ${typingState.handles[1]} are typing...`
                    : 'Several people are typing...'}
                </span>
              </div>
            )}
          </div>

          <div
            style={{ paddingBottom: viewportBottomOffset > 0 ? `${viewportBottomOffset}px` : undefined }}
            className="p-3 border-t border-white/10 bg-[#07070A]/95 backdrop-blur-md transition-all duration-100 shrink-0 relative"
          >
          {/* Quick Emoji Menu Overlay */}
          {isEmojiMenuOpen && (
            <div className="absolute bottom-16 left-4 z-40 flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#0D0D12] border border-white/20 shadow-2xl animate-in zoom-in-95 duration-100">
              {ALLOWED_EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  aria-label={`Insert ${EMOJI_NAMES[emoji]}`}
                  onClick={() => {
                    setInputText((prev) => prev + EMOJI_MAP[emoji]);
                    setIsEmojiMenuOpen(false);
                    textareaRef.current?.focus();
                  }}
                  className="p-1 text-base hover:scale-125 transition-transform cursor-pointer"
                >
                  {EMOJI_MAP[emoji]}
                </button>
              ))}
            </div>
          )}

          {/* GIF Picker Popover */}
          <GifPicker
            isOpen={isGifPickerOpen}
            onClose={() => setIsGifPickerOpen(false)}
            onSelectGif={(gif) => {
              sendMessage(gif.url);
              setIsGifPickerOpen(false);
            }}
          />

          {/* Precision Rounded Pill with Focus Ring */}
          <div className="flex items-center gap-1.5 bg-white/[0.04] border border-white/10 focus-within:border-[#E5202F] focus-within:shadow-[0_0_12px_rgba(229,32,47,0.15)] rounded-2xl px-3 py-1.5 transition-all">
            {/* Emoji Button */}
            <button
              type="button"
              aria-label="Insert emoji"
              onClick={() => setIsEmojiMenuOpen((prev) => !prev)}
              className="p-1 text-[#8E8E9A] hover:text-white rounded-lg transition-colors cursor-pointer shrink-0"
            >
              <Smile className="w-4 h-4" />
            </button>

            {/* GIF Button */}
            <button
              type="button"
              aria-label="Insert GIF"
              onClick={() => setIsGifPickerOpen((prev) => !prev)}
              className="px-1.5 py-0.5 rounded text-[10px] font-bold font-mono text-[#8E8E9A] hover:text-white border border-white/10 hover:border-white/30 transition-colors cursor-pointer shrink-0"
            >
              GIF
            </button>

            {/* Auto-growing Textarea (Zero rectangular native outline) */}
            <textarea
              ref={textareaRef}
              rows={1}
              value={inputText}
              onChange={handleTextareaChange}
              onBlur={() => emitTypingStop()}
              onKeyDown={handleKeyDown}
              placeholder={`Message ${roomDisplayName}...`}
              maxLength={1000}
              className="flex-1 bg-transparent border-0 ring-0 outline-none focus:outline-none focus:ring-0 text-xs sm:text-sm text-white placeholder-[#8E8E9A] resize-none max-h-28 min-h-6 py-1 font-sans"
            />

            {/* Character counter (shown only in last 100 characters) */}
            {inputText.length >= 900 && (
              <span className="text-xs font-mono text-[#8E8E9A] shrink-0 select-none">
                {1000 - inputText.length}
              </span>
            )}

            {/* Round Red Send Button */}
            <button
              type="button"
              aria-label="Send message"
              onClick={handleSend}
              disabled={!isSendActive}
              className={`w-7 h-7 rounded-full transition-all shrink-0 flex items-center justify-center ${
                isSendActive
                  ? 'bg-[#E5202F] text-white shadow-[0_0_10px_rgba(229,32,47,0.5)] hover:bg-[#FF3B47] cursor-pointer scale-105 active:scale-95'
                  : 'bg-white/5 text-[#8E8E9A] opacity-40 cursor-not-allowed'
              }`}
            >
              <Send className="w-3.5 h-3.5 ml-0.5" />
            </button>
          </div>
        </div>
      </>
      )}

      {/* -------------------------------------------------------------------
          5. Room Info & Rules Sheet Modal
         ------------------------------------------------------------------- */}
      <SheetModal
        isOpen={isInfoSheetOpen}
        onClose={() => setIsInfoSheetOpen(false)}
        title={roomDisplayName}
      >
        <div className="space-y-4 text-left">
          <div>
            <div className="text-xs font-bold text-white font-mono uppercase mb-1">About Channel</div>
            <p className="text-xs text-[#ECECF1] leading-relaxed">
              {roomInfo?.description || 'General discussion channel for campus students.'}
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10 space-y-2">
            <div className="text-xs font-bold text-[#FF5A66] font-mono">CAMPUS COMMUNITY RULES</div>
            <ul className="text-xs text-[#8E8E9A] space-y-1 list-disc pl-4">
              <li>Strict student privacy — never post phone numbers or passwords.</li>
              <li>Zero harassment or faculty doxxing.</li>
              <li>3 user flags automatically hide messages pending mod review.</li>
            </ul>
          </div>
        </div>
      </SheetModal>
      </div>

      {/* Optional Desktop Chat Right Info Panel (>= 1400px / 2xl only, hides when empty) */}
      {Boolean(roomInfo?.description) && (
        <aside className="hidden 2xl:flex flex-col w-72 shrink-0 border-l border-white/10 p-4 bg-[#07070A] z-10 select-none overflow-y-auto min-h-0 text-left space-y-4">
          <div>
            <div className="text-xs font-sans uppercase tracking-[0.06em] text-[#8E8E9A] font-semibold mb-1">
              About Channel
            </div>
            <p className="text-xs text-[#ECECF1] leading-relaxed font-sans">
              {roomInfo?.description || ''}
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10 space-y-2">
            <div className="text-xs font-sans font-semibold text-[#FF5A66] uppercase tracking-[0.06em]">
              Room Rules
            </div>
            <ul className="text-xs text-[#8E8E9A] space-y-1 list-disc pl-4 font-sans">
              <li>Strict student privacy.</li>
              <li>Zero harassment or doxxing.</li>
              <li>Respectful campus discourse.</li>
            </ul>
          </div>
        </aside>
      )}
    </div>
  );
};
