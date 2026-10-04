import React, {
  useState,
  useRef,
  useEffect,
  useCallback,
  useLayoutEffect,
} from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  Send,
  Info,
  Reply,
  ArrowDown,
  X,
  ArrowLeft,
  Copy,
  Check,
  Menu,
  Flag,
  Mic,
  Radio,
} from 'lucide-react';
import {
  SheetModal,
  Button,
  Badge,
  Avatar,
  AmbientBackground,
} from '../ui';
import { ReportSheet } from '../ui/ReportSheet';
import { GifPicker } from './GifPicker';
import { NavigationContent } from '../../navigation/NavigationContent';
import {
  ChatMessageItem,
  EMOJI_MAP,
  QUICK_REACTION_EMOJIS,
} from './ChatMessageItem';
import { useRoomSocket } from '../../lib/useRoomSocket';
import { useAuth } from '../../lib/auth';
import { useVoice } from '../../lib/voiceContext';
import {
  type ChatMessageDto,
  type RoomSummaryDto,
} from '@atrifiles/shared';

export interface ChatViewProps {
  roomSlug?: string;
  title?: string;
  subtitle?: string;
  avatar?: string;
  badge?: string;
  onBack?: () => void;
  onOpenInfo?: () => void;
  headerActions?: React.ReactNode;
  placeholder?: string;
}

export const ChatView: React.FC<ChatViewProps> = ({
  roomSlug = 'general',
  title,
  avatar,
  badge,
  onBack,
  onOpenInfo,
  headerActions,
  placeholder,
}) => {
  const currentSlug = roomSlug;
  const navigate = useNavigate();
  const { user } = useAuth();
  const { isInCall, activeChannelSlug, joinChannel, setFullModalOpen } = useVoice();

  const [inputText, setInputText] = useState('');
  const [replyingTo, setReplyingTo] = useState<ChatMessageDto | null>(null);
  const [isGifPickerOpen, setIsGifPickerOpen] = useState(false);
  const [isInfoSheetOpen, setIsInfoSheetOpen] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  // Smart Scrolling state
  const [isAutoScrollPinned, setIsAutoScrollPinned] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);

  // Interaction Modals / Sheets
  const [activeActionMessage, setActiveActionMessage] = useState<ChatMessageDto | null>(null);
  const [reportingMessage, setReportingMessage] = useState<ChatMessageDto | null>(null);
  const [highlightedMessageId, setHighlightedMessageId] = useState<string | null>(null);
  const [actionCopied, setActionCopied] = useState(false);

  // Refs
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const isAutoScrollPinnedRef = useRef(true);
  const hasSettledInitialScrollRef = useRef(false);
  const prevMessagesCountRef = useRef(0);
  const currentRoomSlugRef = useRef(currentSlug);

  // Keep ref in sync with state
  useEffect(() => {
    isAutoScrollPinnedRef.current = isAutoScrollPinned;
  }, [isAutoScrollPinned]);

  // Reset scroll initial state when room changes
  useEffect(() => {
    if (currentRoomSlugRef.current !== currentSlug) {
      currentRoomSlugRef.current = currentSlug;
      hasSettledInitialScrollRef.current = false;
      setIsAutoScrollPinned(true);
      isAutoScrollPinnedRef.current = true;
      setUnreadCount(0);
      setReplyingTo(null);
    }
  }, [currentSlug]);

  // Fetch Room Metadata
  const { data: roomInfo } = useQuery<RoomSummaryDto>({
    queryKey: ['room', currentSlug],
    queryFn: async () => {
      const res = await fetch(`/api/rooms/${currentSlug}`, { credentials: 'include' });
      if (!res.ok) throw new Error('Room not found');
      const data = await res.json();
      return data.room;
    },
    staleTime: 60_000,
  });

  const effectiveTitle = title || roomInfo?.name || 'General Lounge';
  const effectiveBadge = badge || roomInfo?.category || 'CAMPUS';

  // WebSocket Hook
  const {
    messages,
    sendMessage,
    toggleReaction,
    typingState,
    emitTyping,
    emitTypingStop,
  } = useRoomSocket({ roomSlug: currentSlug });

  // Smooth or instant scroll to bottom
  const scrollToBottom = useCallback((smooth = true) => {
    const el = scrollContainerRef.current;
    if (!el) return;
    el.scrollTo({
      top: el.scrollHeight,
      behavior: smooth ? 'smooth' : 'auto',
    });
    setIsAutoScrollPinned(true);
    isAutoScrollPinnedRef.current = true;
    setUnreadCount(0);
  }, []);

  // Initial load auto-scroll: WhatsApp-quality instant positioning without visible jump
  useLayoutEffect(() => {
    if (messages.length > 0) {
      const el = scrollContainerRef.current;
      if (el) {
        el.scrollTop = el.scrollHeight;
        // Schedule multiple RAF passes and a brief timer to guarantee scroll settlement after font/asset layout
        const timeout = setTimeout(() => {
          if (el) el.scrollTop = el.scrollHeight;
        }, 50);

        requestAnimationFrame(() => {
          if (el) el.scrollTop = el.scrollHeight;
          requestAnimationFrame(() => {
            if (el) el.scrollTop = el.scrollHeight;
            hasSettledInitialScrollRef.current = true;
          });
        });

        return () => clearTimeout(timeout);
      }
    }
  }, [currentSlug, messages.length === 0]);

  // Track messages count changes for smart scrolling
  useEffect(() => {
    if (messages.length > prevMessagesCountRef.current) {
      if (isAutoScrollPinnedRef.current) {
        // Auto-follow bottom when user is already near bottom
        requestAnimationFrame(() => {
          const el = scrollContainerRef.current;
          if (el) {
            el.scrollTo({
              top: el.scrollHeight,
              behavior: 'smooth',
            });
          }
        });
      } else {
        // User has scrolled up: increment unread pill counter
        const diff = messages.length - prevMessagesCountRef.current;
        setUnreadCount((prev) => prev + diff);
      }
    }
    prevMessagesCountRef.current = messages.length;
  }, [messages.length]);

  // Keep pinned to bottom on container resize / images loading if currently pinned
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      if (isAutoScrollPinnedRef.current) {
        el.scrollTop = el.scrollHeight;
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Scroll listener for smart scroll detection
  const handleScroll = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const nearBottom = distanceFromBottom < 100;
    setIsAutoScrollPinned(nearBottom);
    isAutoScrollPinnedRef.current = nearBottom;
    if (nearBottom) {
      setUnreadCount(0);
    }
  }, []);

  // Jump to a quoted message with smooth scroll & highlight
  const handleJumpToMessage = useCallback((messageId: string) => {
    const targetElement = document.getElementById(`msg-${messageId}`);
    if (targetElement) {
      targetElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setHighlightedMessageId(messageId);
      setTimeout(() => setHighlightedMessageId(null), 1400);
    }
  }, []);

  // Handle Reply Selection
  const handleSelectReply = useCallback((message: ChatMessageDto) => {
    setReplyingTo(message);
    setActiveActionMessage(null);
    if (textareaRef.current) {
      textareaRef.current.focus();
    }
  }, []);

  // Send Message
  const handleSend = () => {
    const trimmed = inputText.trim();
    if (!trimmed) return;
    sendMessage(
      trimmed,
      replyingTo
        ? { id: replyingTo.id, authorHandle: replyingTo.authorHandle, body: replyingTo.body }
        : undefined,
    );
    setInputText('');
    setReplyingTo(null);
    emitTypingStop();
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
    scrollToBottom(true);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  // Auto-resize textarea
  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInputText(e.target.value);
    emitTyping();
    const el = e.target;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  };

  return (
    <div className="flex flex-col h-full w-full bg-[#09090D] text-white relative overflow-hidden select-none">
      <AmbientBackground intensity="low" />

      {/* 1. Chat Header */}
      <header className="h-14 px-3 sm:px-4 border-b border-white/10 bg-[#0D0D14]/90 backdrop-blur-xl flex items-center justify-between z-20 shrink-0 select-none">
        <div className="flex items-center gap-2 sm:gap-3 overflow-hidden">
          {/* Back Button (custom onBack or Mobile Back to Rooms) */}
          {onBack ? (
            <button
              type="button"
              aria-label="Go back"
              onClick={onBack}
              className="p-2 -ml-1 text-[#8E8E9A] hover:text-white hover:bg-white/10 rounded-xl transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          ) : (
            <button
              type="button"
              aria-label="Back to rooms"
              onClick={() => navigate('/rooms')}
              className="md:hidden p-2 -ml-1 text-[#8E8E9A] hover:text-white hover:bg-white/10 rounded-xl transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}

          {!onBack && (
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setIsDrawerOpen(true)}
              className="md:hidden p-2 text-[#8E8E9A] hover:text-white hover:bg-white/10 rounded-xl transition-colors cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
          )}

          {/* Room / DM Title, Avatar & Badge */}
          <div className="flex items-center gap-2.5 truncate">
            {avatar && <Avatar name={avatar} size="xs" />}
            <span className="text-base font-bold text-white tracking-tight truncate font-sans">
              {effectiveTitle}
            </span>
            <Badge variant="neutral" className="text-[10px] hidden sm:inline-flex uppercase font-mono">
              {effectiveBadge}
            </Badge>
          </div>
        </div>

        {/* Room / DM Header Actions */}
        <div className="flex items-center gap-1.5">
          {headerActions ? (
            headerActions
          ) : (
            <>
              {/* Live Voice Channel Button */}
              {isInCall && activeChannelSlug === currentSlug ? (
                <button
                  type="button"
                  onClick={() => setFullModalOpen(true)}
                  className="px-2.5 py-1.5 rounded-xl bg-[#30D158]/20 border border-[#30D158]/40 text-[#30D158] flex items-center gap-1.5 text-xs font-semibold cursor-pointer animate-pulse"
                >
                  <Radio className="w-3.5 h-3.5" />
                  <span>In Voice</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => joinChannel(currentSlug, effectiveTitle)}
                  className="px-2.5 py-1.5 rounded-xl bg-white/[0.04] border border-white/10 hover:border-[#FF3B47]/40 text-[#8E8E9A] hover:text-white flex items-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Mic className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Voice</span>
                </button>
              )}

              <button
                type="button"
                aria-label="Channel Details"
                onClick={() => {
                  if (onOpenInfo) {
                    onOpenInfo();
                  } else {
                    setIsInfoSheetOpen(true);
                  }
                }}
                className="p-2 text-[#8E8E9A] hover:text-white hover:bg-white/10 rounded-xl transition-colors cursor-pointer"
              >
                <Info className="w-4 h-4" />
              </button>
            </>
          )}
        </div>
      </header>

      {/* 2. Message Stream Container */}
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto overflow-x-hidden relative py-3 space-y-0.5 select-text focus:outline-none"
      >
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-6 text-[#8E8E9A] select-none">
            <div className="w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mb-3">
              <span className="text-xl">💬</span>
            </div>
            <p className="text-sm font-semibold text-white">No messages yet</p>
            <p className="text-xs text-[#8E8E9A] max-w-xs mt-1">
              Be the first operative to break the silence in {effectiveTitle}!
            </p>
          </div>
        ) : (
          messages.map((msg, index) => {
            const isMine = !!user && msg.authorHandle === user.handle;
            const prevMsg = index > 0 ? messages[index - 1] : null;

            // Grouping logic: new group if author changed or >5 mins gap
            const isFirstInGroup =
              !prevMsg ||
              prevMsg.authorHandle !== msg.authorHandle ||
              Math.abs(new Date(msg.createdAt).getTime() - new Date(prevMsg.createdAt).getTime()) > 300_000;

            const isHighlighted = highlightedMessageId === msg.id;

            return (
              <div key={msg.id || `msg-${index}`} id={`msg-${msg.id}`}>
                <ChatMessageItem
                  message={msg}
                  isMine={isMine}
                  isFirstInGroup={isFirstInGroup}
                  isHighlighted={isHighlighted}
                  onReply={handleSelectReply}
                  onToggleReaction={toggleReaction}
                  onJumpToMessage={handleJumpToMessage}
                  onReportMessage={(m) => setReportingMessage(m)}
                  onOpenMobileActions={(m) => setActiveActionMessage(m)}
                />
              </div>
            );
          })
        )}
      </div>

      {/* Floating Smart "New messages" Pill */}
      {!isAutoScrollPinned && (
        <div className="absolute bottom-20 right-5 sm:right-8 z-30 animate-in fade-in slide-in-from-bottom-2 duration-200">
          <button
            type="button"
            onClick={() => scrollToBottom(true)}
            className="px-3.5 py-2 rounded-full bg-[#121218]/95 border border-[#FF3B47]/50 text-xs font-sans text-white shadow-[0_4px_20px_rgba(0,0,0,0.6)] flex items-center gap-2 hover:border-[#FF3B47] hover:scale-105 active:scale-95 transition-all cursor-pointer backdrop-blur-xl group"
          >
            <ArrowDown className="w-3.5 h-3.5 text-[#FF5A66] group-hover:translate-y-0.5 transition-transform" />
            <span className="font-semibold text-white">
              {unreadCount > 0
                ? `${unreadCount} new message${unreadCount > 1 ? 's' : ''}`
                : 'Latest messages'}
            </span>
          </button>
        </div>
      )}

      {/* 3. Composer Section */}
      <footer className="p-2.5 sm:p-3 md:p-4 border-t border-white/10 bg-[#0D0D14]/95 backdrop-blur-xl shrink-0 relative z-20 select-none">
        {/* Typing Indicator */}
        {typingState.count > 0 && (
          <div className="h-4 flex items-center gap-1.5 px-2 mb-1 text-[11px] text-[#8E8E9A] font-sans">
            <span className="flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-[#FF3B47] animate-pulse" />
              <span className="w-1.5 h-1.5 rounded-full bg-[#FF3B47] animate-pulse [animation-delay:150ms]" />
              <span className="w-1.5 h-1.5 rounded-full bg-[#FF3B47] animate-pulse [animation-delay:300ms]" />
            </span>
            <span>
              {typingState.count === 1
                ? `${typingState.handles[0] || 'Someone'} is typing...`
                : `${typingState.count} people typing...`}
            </span>
          </div>
        )}

        {/* Reply Preview Bar */}
        {replyingTo && (
          <div className="flex items-center justify-between px-3 py-1.5 mb-2 rounded-xl bg-white/[0.05] border border-white/10 text-xs font-sans animate-in fade-in slide-in-from-bottom-1 duration-150">
            <div className="flex items-center gap-2 truncate min-w-0 pr-2">
              <Reply className="w-3.5 h-3.5 text-[#FF5A66] shrink-0" />
              <span className="text-[#8E8E9A] shrink-0">Replying to</span>
              <span className="font-semibold text-white shrink-0">@{replyingTo.authorHandle}</span>
              <span className="text-[#8E8E9A] truncate ml-1 text-[11px]">"{replyingTo.body}"</span>
            </div>
            <button
              type="button"
              aria-label="Cancel reply"
              onClick={() => setReplyingTo(null)}
              className="p-1 text-[#8E8E9A] hover:text-white rounded-lg cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* GIF Picker Popover */}
        <GifPicker
          isOpen={isGifPickerOpen}
          onClose={() => setIsGifPickerOpen(false)}
          onSelectGif={(gif) => {
            sendMessage(
              gif.url,
              replyingTo
                ? { id: replyingTo.id, authorHandle: replyingTo.authorHandle, body: replyingTo.body }
                : undefined,
            );
            setIsGifPickerOpen(false);
            setReplyingTo(null);
            scrollToBottom(true);
          }}
        />

        {/* Input Pill */}
        <div className="flex items-center gap-2 bg-white/[0.04] border border-white/10 focus-within:border-[#FF3B47] rounded-2xl px-2.5 sm:px-3 py-1.5 transition-all">
          <button
            type="button"
            aria-label="Insert GIF"
            onClick={() => setIsGifPickerOpen((prev) => !prev)}
            className="px-2 py-1 rounded-lg text-xs font-mono font-bold text-[#8E8E9A] hover:text-white border border-white/10 hover:border-white/30 transition-colors cursor-pointer shrink-0"
          >
            GIF
          </button>

          <textarea
            ref={textareaRef}
            rows={1}
            value={inputText}
            onChange={handleInputChange}
            onBlur={() => emitTypingStop()}
            onKeyDown={handleKeyDown}
            placeholder={placeholder || `Message ${effectiveTitle}...`}
            maxLength={1000}
            className="flex-1 bg-transparent border-0 ring-0 outline-none text-xs sm:text-sm text-white placeholder-[#8E8E9A] resize-none max-h-28 min-h-6 py-1 font-sans select-text"
          />

          <Button
            variant="primary"
            size="sm"
            disabled={!inputText.trim()}
            onClick={handleSend}
            className="rounded-xl shadow-[0_0_12px_rgba(255,59,71,0.35)] shrink-0 px-3 py-1.5"
          >
            <Send className="w-3.5 h-3.5" />
          </Button>
        </div>
      </footer>

      {/* Mobile Slide-in Drawer with full Navigation Content */}
      {isDrawerOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex select-none font-sans animate-in fade-in duration-200">
          <div
            className="fixed inset-0 bg-black/80 backdrop-blur-md"
            onClick={() => setIsDrawerOpen(false)}
            aria-hidden="true"
          />
          <div className="relative w-4/5 max-w-xs h-full bg-[#0D0D14] border-r border-white/10 shadow-2xl flex flex-col z-10 animate-in slide-in-from-left duration-250">
            <NavigationContent
              variant="drawer"
              onCloseDrawer={() => setIsDrawerOpen(false)}
            />
          </div>
        </div>
      )}

      {/* Mobile / Context Actions Modal */}
      <SheetModal
        isOpen={!!activeActionMessage}
        onClose={() => {
          setActiveActionMessage(null);
          setActionCopied(false);
        }}
        title="Message Actions"
      >
        {activeActionMessage && (
          <div className="space-y-4 text-left font-sans select-none">
            {/* Message Preview Snippet */}
            <div className="p-3 rounded-xl bg-white/[0.03] border border-white/10 text-xs">
              <span className="font-semibold text-white block mb-1">
                @{activeActionMessage.authorHandle}
              </span>
              <p className="text-white/80 line-clamp-3 select-text">
                {activeActionMessage.body}
              </p>
            </div>

            {/* Quick Emoji Reaction Strip */}
            <div>
              <div className="text-[11px] font-mono text-[#8E8E9A] uppercase tracking-wider mb-2">
                Quick React
              </div>
              <div className="flex items-center justify-between gap-1 p-2 rounded-2xl bg-white/[0.04] border border-white/10">
                {QUICK_REACTION_EMOJIS.map((emojiKey) => {
                  const isReacted = activeActionMessage.reactions?.[emojiKey]?.reacted;
                  return (
                    <button
                      key={emojiKey}
                      type="button"
                      onClick={() => {
                        toggleReaction(activeActionMessage.id, emojiKey);
                        setActiveActionMessage(null);
                      }}
                      className={`flex-1 py-2 rounded-xl text-xl flex items-center justify-center transition-transform hover:scale-125 active:scale-95 cursor-pointer ${
                        isReacted ? 'bg-[#FF3B47]/20 ring-1 ring-[#FF3B47]/50' : 'hover:bg-white/10'
                      }`}
                    >
                      {EMOJI_MAP[emojiKey]}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Action Buttons with >=44px Touch Targets */}
            <div className="space-y-2 pt-2 border-t border-white/10">
              {/* Reply */}
              <button
                type="button"
                onClick={() => handleSelectReply(activeActionMessage)}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 flex items-center gap-3 text-sm font-semibold text-white transition-colors cursor-pointer"
              >
                <Reply className="w-4 h-4 text-[#FF5A66]" />
                <span>Reply to message</span>
              </button>

              {/* Copy */}
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(activeActionMessage.body);
                  } catch {
                    // Fallback
                  }
                  setActionCopied(true);
                  setTimeout(() => {
                    setActionCopied(false);
                    setActiveActionMessage(null);
                  }, 600);
                }}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 flex items-center gap-3 text-sm font-semibold text-white transition-colors cursor-pointer"
              >
                {actionCopied ? (
                  <>
                    <Check className="w-4 h-4 text-[#30D158]" />
                    <span className="text-[#30D158]">Copied to clipboard</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4 text-[#8E8E9A]" />
                    <span>Copy text</span>
                  </>
                )}
              </button>

              {/* Report */}
              <button
                type="button"
                onClick={() => {
                  const target = activeActionMessage;
                  setActiveActionMessage(null);
                  setReportingMessage(target);
                }}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-white/[0.04] hover:bg-[#FF3B47]/15 border border-white/10 hover:border-[#FF3B47]/30 flex items-center gap-3 text-sm font-semibold text-[#FF5A66] transition-colors cursor-pointer"
              >
                <Flag className="w-4 h-4 text-[#FF5A66]" />
                <span>Report message</span>
              </button>
            </div>
          </div>
        )}
      </SheetModal>

      {/* Report Modal */}
      {reportingMessage && (
        <ReportSheet
          isOpen={!!reportingMessage}
          onClose={() => setReportingMessage(null)}
          targetType="message"
          targetId={reportingMessage.id}
          targetLabel={`Message from @${reportingMessage.authorHandle}`}
        />
      )}

      {/* Room Details Modal */}
      <SheetModal
        isOpen={isInfoSheetOpen}
        onClose={() => setIsInfoSheetOpen(false)}
        title={effectiveTitle}
      >
        <div className="space-y-4 text-left font-sans">
          <div>
            <div className="text-xs font-bold text-white uppercase tracking-wider mb-1">
              About Channel
            </div>
            <p className="text-xs text-[#ECECF1] leading-relaxed">
              {roomInfo?.description || 'General discussion channel for campus students.'}
            </p>
          </div>
          <div className="pt-3 border-t border-white/10">
            <div className="text-xs font-mono text-[#8E8E9A]">Category: {roomInfo?.category || 'social'}</div>
          </div>
        </div>
      </SheetModal>
    </div>
  );
};
