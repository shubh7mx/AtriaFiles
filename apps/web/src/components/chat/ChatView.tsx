import React, {
  useState,
  useRef,
  useEffect,
  useCallback,
} from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { useQuery } from '@tanstack/react-query';
import {
  Send,
  Info,
  Reply,
  Sparkles,
  ArrowDown,
  X,
} from 'lucide-react';
import {
  Avatar,
  SheetModal,
  Button,
  Badge,
} from '../ui';
import { GifPicker } from './GifPicker';
import { useRoomSocket } from '../../lib/useRoomSocket';
import { useAuth } from '../../lib/auth';
import { UserLink } from '../profile/UserLink';
import {
  type ChatMessageDto,
  type RoomSummaryDto,
} from '@atrifiles/shared';

type ReactionType = 'heart' | 'fire' | 'laugh' | 'eyes' | 'clap' | 'skull';

export interface ChatViewProps {
  roomSlug?: string;
  isDirectMessage?: boolean;
  dmRecipientHandle?: string;
  onOpenInfo?: () => void;
}

const EMOJI_MAP: Record<ReactionType, string> = {
  heart: '❤️',
  fire: '🔥',
  laugh: '😂',
  eyes: '👀',
  clap: '👏',
  skull: '💀',
};

function formatTime(iso: string) {
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export const ChatView: React.FC<ChatViewProps> = ({
  roomSlug = 'general',
  onOpenInfo,
}) => {
  const currentSlug = roomSlug;
  const { user } = useAuth();
  const [inputText, setInputText] = useState('');
  const [replyingTo, setReplyingTo] = useState<ChatMessageDto | null>(null);
  const [isGifPickerOpen, setIsGifPickerOpen] = useState(false);
  const [isInfoSheetOpen, setIsInfoSheetOpen] = useState(false);
  const [isAutoScrollPinned, setIsAutoScrollPinned] = useState(true);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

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

  const roomDisplayName = roomInfo?.name || 'General Lounge';

  // WebSocket Hook
  const {
    messages,
    sendMessage,
    toggleReaction,
    emitTyping,
    emitTypingStop,
  } = useRoomSocket({ roomSlug: currentSlug });

  // TanStack Virtualizer
  const rowVirtualizer = useVirtualizer({
    count: messages.length,
    getScrollElement: () => scrollContainerRef.current,
    estimateSize: () => 64,
    overscan: 10,
  });

  // Track scroll position for stick-to-bottom pinning (<80px from bottom)
  const handleScroll = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const isAtBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
    setIsAutoScrollPinned(isAtBottom);
  }, []);

  // Stick-to-bottom auto-scroll effect
  useEffect(() => {
    if (isAutoScrollPinned && scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = scrollContainerRef.current.scrollHeight;
    }
  }, [messages.length, isAutoScrollPinned]);

  const scrollToBottom = () => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTo({
        top: scrollContainerRef.current.scrollHeight,
        behavior: 'smooth',
      });
      setIsAutoScrollPinned(true);
    }
  };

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
    setIsAutoScrollPinned(true);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="w-full h-full flex flex-col bg-[#07070A] overflow-hidden select-text text-left font-sans">
      {/* 1. Header (Sticky, clean full-bleed) */}
      <header className="h-14 px-4 md:px-6 border-b border-white/10 flex items-center justify-between bg-[#121218]/90 backdrop-blur-md shrink-0 select-none z-10">
        <div className="flex items-center gap-3 min-w-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-sm sm:text-base font-bold text-white font-sans truncate">
                {roomDisplayName}
              </h1>
              {roomInfo?.type === 'feedback' && (
                <Badge variant="accent" size="sm">BOARD</Badge>
              )}
            </div>
            <p className="text-[11px] text-[#8E8E9A] font-sans truncate max-w-md hidden sm:block">
              {roomInfo?.description}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            aria-label="Room details & rules"
            onClick={() => {
              if (onOpenInfo) onOpenInfo();
              else setIsInfoSheetOpen(true);
            }}
            className="p-2 rounded-xl text-[#8E8E9A] hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
          >
            <Info className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* 2. Message List Area */}
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto px-4 md:px-6 py-4 select-text custom-thin-scrollbar relative"
      >
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-center space-y-3 select-none">
            <div className="w-12 h-12 rounded-2xl bg-[#E5202F]/10 border border-[#E5202F]/20 flex items-center justify-center text-[#E5202F]">
              <Sparkles className="w-6 h-6" />
            </div>
            <div className="text-sm font-semibold text-white font-sans">It's quiet in here.</div>
            <div className="text-xs text-[#8E8E9A] max-w-xs font-sans">
              Be the first student to say hi in {roomDisplayName}.
            </div>
          </div>
        ) : (
          <div
            className="w-full relative"
            style={{ height: `${rowVirtualizer.getTotalSize()}px` }}
          >
            {rowVirtualizer.getVirtualItems().map((virtualRow) => {
              const idx = virtualRow.index;
              const msg = messages[idx];
              if (!msg) return null;

              const prevMsg = idx > 0 ? messages[idx - 1] : null;
              const isFirstInGroup = !prevMsg || prevMsg.authorHandle !== msg.authorHandle || (new Date(msg.createdAt).getTime() - new Date(prevMsg.createdAt).getTime() > 5 * 60 * 1000);
              const isMine = msg.authorHandle === user?.handle;
              const isMedia = /(giphy\.com|media\.giphy\.com|\.(gif|png|jpe?g|webp))/i.test(msg.body.trim());

              return (
                <div
                  key={msg.id || virtualRow.key}
                  data-index={virtualRow.index}
                  ref={rowVirtualizer.measureElement}
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    width: '100%',
                    transform: `translateY(${virtualRow.start}px)`,
                  }}
                  className={`group px-2 sm:px-3 py-1.5 rounded-xl transition-colors hover:bg-white/[0.03] ${
                    isFirstInGroup ? 'mt-2' : ''
                  }`}
                >
                  <div className="flex items-start gap-3 w-full">
                    {/* 36px Avatar on first message of group */}
                    {isFirstInGroup ? (
                      <UserLink handle={msg.authorHandle}>
                        <Avatar name={msg.authorHandle} size="sm" className="w-9 h-9 shrink-0 mt-0.5" />
                      </UserLink>
                    ) : (
                      <div className="w-9 shrink-0" />
                    )}

                    {/* Message Content Column (Fills remaining width) */}
                    <div className="flex-1 min-w-0">
                      {isFirstInGroup && (
                        <div className="flex items-center gap-2 mb-0.5">
                          <UserLink handle={msg.authorHandle}>
                            <span className="text-xs sm:text-sm font-medium text-white hover:underline cursor-pointer">
                              {msg.authorHandle}
                              {isMine && <span className="text-[#8E8E9A] text-xs font-normal ml-1">(you)</span>}
                            </span>
                          </UserLink>
                          <span className="text-[10px] font-mono text-[#8E8E9A]">
                            {formatTime(msg.createdAt)}
                          </span>
                        </div>
                      )}

                      {/* Reply Quote Preview */}
                      {msg.replyTo && (
                        <div className="mb-1 text-xs text-[#8E8E9A] bg-white/[0.03] border-l-2 border-[#E5202F] px-2 py-0.5 rounded flex items-center gap-1.5 truncate max-w-lg">
                          <span className="font-semibold text-white/80 shrink-0">@{msg.replyTo.authorHandle}:</span>
                          <span className="truncate">{msg.replyTo.body}</span>
                        </div>
                      )}

                      {/* Message Body or Visual Media Card */}
                      {isMedia ? (
                        <div className="my-1 rounded-2xl overflow-hidden max-w-sm max-h-72 border border-white/10 bg-black/40 inline-block">
                          <img
                            src={msg.body.trim()}
                            alt="GIF Media"
                            loading="lazy"
                            className="w-full h-auto max-h-72 object-contain rounded-2xl"
                          />
                        </div>
                      ) : (
                        <p className="text-xs sm:text-sm text-[#ECECF1] leading-relaxed break-words [overflow-wrap:anywhere] font-sans">
                          {msg.body}
                        </p>
                      )}

                      {/* Reaction Badges */}
                      {msg.reactions && Object.entries(msg.reactions).some(([_, r]) => (r as any).count > 0) && (
                        <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                          {Object.entries(msg.reactions).map(([emoji, r]) => {
                            const count = (r as any).count || 0;
                            const reacted = (r as any).reacted || false;
                            if (count === 0) return null;
                            return (
                              <button
                                key={emoji}
                                type="button"
                                onClick={() => toggleReaction(msg.id, emoji as ReactionType)}
                                className={`px-2 py-0.5 rounded-full text-xs flex items-center gap-1 border transition-all cursor-pointer ${
                                  reacted
                                    ? 'bg-[#E5202F]/15 border-[#E5202F]/40 text-white'
                                    : 'bg-white/5 border-white/10 text-[#8E8E9A] hover:text-white'
                                }`}
                              >
                                <span>{EMOJI_MAP[emoji as ReactionType]}</span>
                                <span className="font-mono text-[10px]">{count}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Floating Scroll-to-Bottom Pill */}
      {!isAutoScrollPinned && (
        <div className="absolute bottom-20 right-6 z-30">
          <button
            type="button"
            onClick={scrollToBottom}
            className="px-3 py-1.5 rounded-full bg-[#121218]/95 border border-white/20 text-xs font-sans text-white shadow-2xl flex items-center gap-1.5 hover:bg-[#1E1E28] transition-all cursor-pointer"
          >
            <ArrowDown className="w-3.5 h-3.5" />
            <span>New messages</span>
          </button>
        </div>
      )}

      {/* 3. Composer Section (Full width, bottom pinned) */}
      <footer className="p-3 md:p-4 border-t border-white/10 bg-[#0D0D14]/95 backdrop-blur-xl shrink-0 relative">
        {/* Reply banner */}
        {replyingTo && (
          <div className="flex items-center justify-between px-3 py-1.5 mb-2 rounded-xl bg-white/[0.04] border border-white/10 text-xs font-sans">
            <div className="flex items-center gap-1.5 truncate">
              <Reply className="w-3.5 h-3.5 text-[#E5202F]" />
              <span className="text-[#8E8E9A]">Replying to</span>
              <span className="font-semibold text-white">@{replyingTo.authorHandle}</span>
            </div>
            <button
              type="button"
              onClick={() => setReplyingTo(null)}
              className="p-1 text-[#8E8E9A] hover:text-white rounded-lg cursor-pointer"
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
          }}
        />

        {/* Input Pill */}
        <div className="flex items-center gap-2 bg-white/[0.04] border border-white/10 focus-within:border-[#E5202F] rounded-2xl px-3 py-2 transition-all">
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
            onChange={(e) => {
              setInputText(e.target.value);
              emitTyping();
            }}
            onBlur={() => emitTypingStop()}
            onKeyDown={handleKeyDown}
            placeholder={`Message ${roomDisplayName}...`}
            maxLength={1000}
            className="flex-1 bg-transparent border-0 ring-0 outline-none text-xs sm:text-sm text-white placeholder-[#8E8E9A] resize-none max-h-28 min-h-6 py-1 font-sans"
          />

          <Button
            variant="primary"
            size="sm"
            disabled={!inputText.trim()}
            onClick={handleSend}
            className="rounded-xl shadow-[0_0_12px_rgba(229,32,47,0.35)] shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
          </Button>
        </div>
      </footer>

      {/* Room Details Modal */}
      <SheetModal
        isOpen={isInfoSheetOpen}
        onClose={() => setIsInfoSheetOpen(false)}
        title={roomDisplayName}
      >
        <div className="space-y-4 text-left font-sans">
          <div>
            <div className="text-xs font-bold text-white uppercase tracking-wider mb-1">About Channel</div>
            <p className="text-xs text-[#ECECF1] leading-relaxed">
              {roomInfo?.description || 'General discussion channel for campus students.'}
            </p>
          </div>
        </div>
      </SheetModal>
    </div>
  );
};
