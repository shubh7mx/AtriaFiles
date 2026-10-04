import { useEffect, useRef, useState, useCallback } from 'react';
import {
  type ChatMessageDto,
  type AllowedEmoji,
  type ReactionSummary,
  type WsServerEvent,
  ALLOWED_EMOJIS,
} from '@atrifiles/shared';
import { useAuth } from './auth';
import { wsManager } from './wsManager';

function createEmptyReactions(): ReactionSummary {
  const summary: Record<string, { count: number; reacted: boolean }> = {};
  for (const emoji of ALLOWED_EMOJIS) {
    summary[emoji] = { count: 0, reacted: false };
  }
  return summary as ReactionSummary;
}

export interface OptimisticChatMessage extends ChatMessageDto {
  isOptimistic?: boolean;
  failed?: boolean;
}

export interface UseRoomSocketOptions {
  roomSlug: string;
  onMessageReceived?: (msg: ChatMessageDto) => void;
  onReactionUpdated?: (messageId: string, reactions: ReactionSummary) => void;
}

export interface TypingState {
  handles: string[];
  count: number;
}

/**
 * Reconciles and dedupes messages list combining confirmed server messages and pending optimistic entries.
 */
function reconcileMessages(
  serverMap: Map<string, OptimisticChatMessage>,
  pendingMap: Map<string, OptimisticChatMessage>,
): OptimisticChatMessage[] {
  const confirmed = Array.from(serverMap.values()).sort((a, b) => {
    return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
  });

  const pending = Array.from(pendingMap.values());
  return [...confirmed, ...pending];
}

export function useRoomSocket({
  roomSlug,
  onMessageReceived,
  onReactionUpdated,
}: UseRoomSocketOptions) {
  const { user, isAuthenticated } = useAuth();

  const [isConnected, setIsConnected] = useState(() => wsManager.getConnected());
  const [onlineCount, setOnlineCount] = useState(1);
  const [typingState, setTypingState] = useState<TypingState>({ handles: [], count: 0 });

  // Maps holding authoritative server state and pending optimistic sends
  const serverMapRef = useRef<Map<string, OptimisticChatMessage>>(new Map());
  const pendingMapRef = useRef<Map<string, OptimisticChatMessage>>(new Map());
  const pendingTimeoutsRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const lastTypingEmitRef = useRef<number>(0);
  const typingStopTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [messages, setMessages] = useState<OptimisticChatMessage[]>([]);

  // Synchronize state from internal refs
  const syncMessages = useCallback(() => {
    const list = reconcileMessages(serverMapRef.current, pendingMapRef.current);
    setMessages(list);
  }, []);

  // Fetch initial history via HTTP
  useEffect(() => {
    if (!roomSlug) return;

    let isMounted = true;
    serverMapRef.current.clear();
    pendingMapRef.current.clear();
    syncMessages();

    fetch(`/api/rooms/${roomSlug}/messages`, { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : Promise.reject(res)))
      .then((data) => {
        if (!isMounted) return;
        if (data.messages && Array.isArray(data.messages)) {
          for (const m of data.messages) {
            serverMapRef.current.set(m.id, {
              ...m,
              mine: user ? m.authorHandle === user.handle : false,
              isOptimistic: false,
            });
          }
          syncMessages();
        }
      })
      .catch((err) => {
        console.warn(`[useRoomSocket] Error fetching initial history for ${roomSlug}:`, err);
      });

    return () => {
      isMounted = false;
    };
  }, [roomSlug, user, syncMessages]);

  // Subscribe to connection status
  useEffect(() => {
    const unsubscribe = wsManager.onConnectionChange((connected: boolean) => {
      setIsConnected(connected);
    });
    return () => {
      unsubscribe();
    };
  }, []);

  // Subscribe to WebSocket events for this room
  useEffect(() => {
    if (!roomSlug) return;

    const handleEvent = (payload: WsServerEvent) => {
      // 1. New Message Broadcast
      if (payload.type === 'message') {
        const incoming = payload.message;
        const matchesRoom =
          incoming.roomSlug === roomSlug ||
          incoming.roomId === roomSlug ||
          !incoming.roomSlug;

        if (matchesRoom) {
          const isMine = user ? incoming.authorHandle === user.handle : false;
          const finalized: OptimisticChatMessage = {
            ...incoming,
            mine: isMine,
            isOptimistic: false,
          };

          if (incoming.clientMsgId && pendingMapRef.current.has(incoming.clientMsgId)) {
            pendingMapRef.current.delete(incoming.clientMsgId);
            const t = pendingTimeoutsRef.current.get(incoming.clientMsgId);
            if (t) {
              clearTimeout(t);
              pendingTimeoutsRef.current.delete(incoming.clientMsgId);
            }
          }

          serverMapRef.current.set(incoming.id, finalized);
          syncMessages();
          onMessageReceived?.(finalized);
        }
      }

      // 2. Message ACK
      else if (payload.type === 'ack') {
        const clientMsgId = payload.clientMsgId || payload.tempId;
        if (clientMsgId && pendingMapRef.current.has(clientMsgId)) {
          const pending = pendingMapRef.current.get(clientMsgId)!;
          pendingMapRef.current.delete(clientMsgId);
          const t = pendingTimeoutsRef.current.get(clientMsgId);
          if (t) {
            clearTimeout(t);
            pendingTimeoutsRef.current.delete(clientMsgId);
          }

          serverMapRef.current.set(payload.messageId, {
            ...pending,
            id: payload.messageId,
            isOptimistic: false,
            failed: false,
          });
          syncMessages();
        }
      }

      // 3. Reaction Update
      else if (payload.type === 'reaction') {
        if (serverMapRef.current.has(payload.messageId)) {
          const msg = serverMapRef.current.get(payload.messageId)!;
          const currentHandle = user?.handle;
          const isFromSelf = Boolean(
            (payload as any).userHandle && currentHandle && (payload as any).userHandle === currentHandle,
          );

          const prevSummary = msg.reactions || createEmptyReactions();
          const nextSummary = createEmptyReactions();

          for (const emoji of ALLOWED_EMOJIS) {
            const serverCount = payload.reactions?.[emoji]?.count ?? 0;
            const myReacted = isFromSelf
              ? (payload.reactions?.[emoji]?.reacted ?? false)
              : (prevSummary[emoji]?.reacted ?? false);
            nextSummary[emoji] = {
              count: serverCount,
              reacted: myReacted,
            };
          }

          serverMapRef.current.set(payload.messageId, {
            ...msg,
            reactions: nextSummary,
          });
          syncMessages();
          onReactionUpdated?.(payload.messageId, nextSummary);
        }
      }

      // 4. Presence Update
      else if (payload.type === 'presence') {
        if (payload.room === roomSlug) {
          setOnlineCount(payload.count);
        }
      }

      // 5. Typing State
      else if (payload.type === 'typing_state') {
        if (payload.room === roomSlug) {
          const filteredHandles = payload.handles.filter((h) => !user || h !== user.handle);
          const filteredCount = user && payload.handles.includes(user.handle) ? Math.max(0, payload.count - 1) : payload.count;
          setTypingState({ handles: filteredHandles, count: filteredCount });
        }
      }
    };

    const unsubscribe = wsManager.subscribeRoom(roomSlug, handleEvent);
    return () => {
      unsubscribe();
    };
  }, [isAuthenticated, roomSlug, user, syncMessages, onMessageReceived, onReactionUpdated]);

  // Clean up timeouts on unmount
  useEffect(() => {
    return () => {
      pendingTimeoutsRef.current.forEach((t) => clearTimeout(t));
      pendingTimeoutsRef.current.clear();
      if (typingStopTimeoutRef.current) {
        clearTimeout(typingStopTimeoutRef.current);
      }
    };
  }, []);

  const emitTyping = useCallback(() => {
    if (typeof document !== 'undefined' && document.hidden) return;

    const now = Date.now();
    if (now - lastTypingEmitRef.current > 3000) {
      lastTypingEmitRef.current = now;
      wsManager.send({
        type: 'typing',
        room: roomSlug,
      });
    }

    if (typingStopTimeoutRef.current) {
      clearTimeout(typingStopTimeoutRef.current);
    }
    typingStopTimeoutRef.current = setTimeout(() => {
      wsManager.send({
        type: 'typing_stop',
        room: roomSlug,
      });
    }, 6000);
  }, [roomSlug]);

  const emitTypingStop = useCallback(() => {
    if (typingStopTimeoutRef.current) {
      clearTimeout(typingStopTimeoutRef.current);
      typingStopTimeoutRef.current = null;
    }
    wsManager.send({
      type: 'typing_stop',
      room: roomSlug,
    });
  }, [roomSlug]);

  // Send Message with WebSocket and HTTP Fallback
  const sendMessage = useCallback(
    async (
      body: string,
      replyTo?: { id: string; authorHandle: string; body: string } | null,
      existingClientMsgId?: string,
    ) => {
      if (!body.trim() || !user) return;

      emitTypingStop();

      const clientMsgId =
        existingClientMsgId ||
        (typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `cmsg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);

      const optimisticMsg: OptimisticChatMessage = {
        id: clientMsgId,
        clientMsgId,
        tempId: clientMsgId,
        roomId: '',
        roomSlug,
        authorHandle: user.handle,
        authorAvatarSeed: 0,
        body: body.trim(),
        replyTo: replyTo || undefined,
        reactions: {
          heart: { count: 0, reacted: false },
          fire: { count: 0, reacted: false },
          laugh: { count: 0, reacted: false },
          eyes: { count: 0, reacted: false },
          clap: { count: 0, reacted: false },
          skull: { count: 0, reacted: false },
        },
        status: 'visible',
        mine: true,
        isOptimistic: true,
        failed: false,
        createdAt: new Date().toISOString(),
      };

      pendingMapRef.current.set(clientMsgId, optimisticMsg);
      syncMessages();

      // 1. Send over WebSocket
      wsManager.send({
        type: 'send',
        room: roomSlug,
        body: body.trim(),
        clientMsgId,
        replyToId: replyTo?.id,
      });

      // 2. Resilient HTTP Fallback in parallel
      try {
        const res = await fetch(`/api/rooms/${roomSlug}/messages`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            body: body.trim(),
            replyToId: replyTo?.id,
            clientMsgId,
          }),
        });

        if (res.ok) {
          const data = await res.json();
          if (data.message && data.message.id) {
            pendingMapRef.current.delete(clientMsgId);
            serverMapRef.current.set(data.message.id, {
              ...data.message,
              mine: true,
              isOptimistic: false,
              failed: false,
            });
            syncMessages();
          }
        }
      } catch {
        // WebSocket or subsequent poll will reconcile
      }

      // Timeout failure safety (8 seconds)
      const timeoutId = setTimeout(() => {
        if (pendingMapRef.current.has(clientMsgId)) {
          const item = pendingMapRef.current.get(clientMsgId)!;
          pendingMapRef.current.set(clientMsgId, { ...item, isOptimistic: false, failed: true });
          syncMessages();
        }
      }, 8000);

      pendingTimeoutsRef.current.set(clientMsgId, timeoutId);
    },
    [roomSlug, user, emitTypingStop, syncMessages],
  );

  const retryMessage = useCallback(
    (clientMsgId: string) => {
      const msg = pendingMapRef.current.get(clientMsgId);
      if (!msg) return;

      pendingMapRef.current.set(clientMsgId, { ...msg, isOptimistic: true, failed: false });
      syncMessages();

      wsManager.send({
        type: 'send',
        room: roomSlug,
        body: msg.body,
        clientMsgId,
        replyToId: msg.replyTo?.id,
      });
    },
    [roomSlug, syncMessages],
  );

  // Toggle Reaction with Optimistic Update + Authoritative HTTP Persistence (broadcasts over WS to all clients)
  const toggleReaction = useCallback(
    async (messageId: string, emoji: AllowedEmoji) => {
      // 1. Snapshot previous state for rollback if needed
      const target = serverMapRef.current.get(messageId) || pendingMapRef.current.get(messageId);
      const originalReactions = target ? { ...target.reactions } : undefined;

      // 2. Immediate optimistic update (runs instantly for maximum responsiveness)
      if (target) {
        const prevSummary = target.reactions || createEmptyReactions();
        const currentEmojiState = prevSummary[emoji] || { count: 0, reacted: false };
        const nextReacted = !currentEmojiState.reacted;
        const nextCount = Math.max(0, currentEmojiState.count + (nextReacted ? 1 : -1));

        const nextSummary: ReactionSummary = {
          ...prevSummary,
          [emoji]: { count: nextCount, reacted: nextReacted },
        };

        serverMapRef.current.set(messageId, {
          ...target,
          reactions: nextSummary,
        });
        syncMessages();
        onReactionUpdated?.(messageId, nextSummary);
      }

      // 3. HTTP Persistence with authoritative server broadcast and rollback on error
      try {
        const res = await fetch(`/api/rooms/messages/${messageId}/reactions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ emoji }),
        });
        if (!res.ok) {
          throw new Error('Reaction failed');
        }
        const data = await res.json();
        if (data.ok && data.reactions) {
          const currentTarget = serverMapRef.current.get(messageId);
          if (currentTarget) {
            serverMapRef.current.set(messageId, {
              ...currentTarget,
              reactions: data.reactions,
            });
            syncMessages();
            onReactionUpdated?.(messageId, data.reactions);
          }
        }
      } catch (err) {
        // Rollback on failure
        if (target && originalReactions) {
          serverMapRef.current.set(messageId, {
            ...target,
            reactions: originalReactions as ReactionSummary,
          });
          syncMessages();
          onReactionUpdated?.(messageId, originalReactions as ReactionSummary);
        }
      }
    },
    [syncMessages, onReactionUpdated],
  );

  return {
    messages,
    isConnected,
    onlineCount,
    typingState,
    sendMessage,
    retryMessage,
    toggleReaction,
    setMessages,
    emitTyping,
    emitTypingStop,
  };
}
