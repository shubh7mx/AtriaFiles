import { useEffect, useRef, useState, useCallback } from 'react';
import type {
  ChatMessageDto,
  AllowedEmoji,
  ReactionSummary,
  WsServerEvent,
} from '@atrifiles/shared';
import { useAuth } from './auth';
import { wsManager } from './wsManager';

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
  // Sort confirmed server messages chronologically
  const confirmed = Array.from(serverMap.values()).sort((a, b) => {
    return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
  });

  // Append any still-pending optimistic messages at the end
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

  // Subscribe to connection state changes
  useEffect(() => {
    setIsConnected(wsManager.getConnected());
    wsManager.connect();
    const unsubscribe = wsManager.onConnectionChange((connected) => {
      setIsConnected(connected);
    });
    return () => {
      unsubscribe();
    };
  }, []);

  // Last typing emit timestamp for leading-edge 3000ms throttle
  const lastTypingEmitRef = useRef<number>(0);
  const typingStopTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Deduplication Stores
  const serverMapRef = useRef<Map<string, OptimisticChatMessage>>(new Map());
  const pendingMapRef = useRef<Map<string, OptimisticChatMessage>>(new Map());
  const pendingTimeoutsRef = useRef<Map<string, NodeJS.Timeout>>(new Map());

  const [messages, setMessagesState] = useState<OptimisticChatMessage[]>([]);

  // Update visible message list
  const syncMessages = useCallback(() => {
    const combined = reconcileMessages(serverMapRef.current, pendingMapRef.current);
    setMessagesState(combined);
  }, []);

  // Update base initial history
  const setMessages = useCallback(
    (updater: OptimisticChatMessage[] | ((prev: OptimisticChatMessage[]) => OptimisticChatMessage[])) => {
      if (typeof updater === 'function') {
        const updated = updater(Array.from(serverMapRef.current.values()));
        serverMapRef.current.clear();
        for (const m of updated) {
          serverMapRef.current.set(m.id, {
            ...m,
            mine: user ? m.authorHandle === user.handle : false,
            isOptimistic: false,
          });
        }
      } else {
        serverMapRef.current.clear();
        for (const m of updater) {
          serverMapRef.current.set(m.id, {
            ...m,
            mine: user ? m.authorHandle === user.handle : false,
            isOptimistic: false,
          });
        }
      }
      syncMessages();
    },
    [user, syncMessages],
  );

  // Subscribe to room events via StrictMode-safe singleton
  useEffect(() => {
    if (!isAuthenticated || !roomSlug) return;

    const handleEvent = (payload: WsServerEvent) => {
      // 1. New or updated Message
      if (payload.type === 'message') {
        const incoming = payload.message;
        if (incoming.roomSlug === roomSlug) {
          const isMine = user ? incoming.authorHandle === user.handle : false;
          const finalized: OptimisticChatMessage = {
            ...incoming,
            mine: isMine,
            isOptimistic: false,
            failed: false,
          };

          // Reconcile: If this message had a clientMsgId, remove from pending
          if (incoming.clientMsgId && pendingMapRef.current.has(incoming.clientMsgId)) {
            pendingMapRef.current.delete(incoming.clientMsgId);
            const t = pendingTimeoutsRef.current.get(incoming.clientMsgId);
            if (t) {
              clearTimeout(t);
              pendingTimeoutsRef.current.delete(incoming.clientMsgId);
            }
          }

          // Store in server map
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

          // Move to server map under its official server message ID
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
          serverMapRef.current.set(payload.messageId, {
            ...msg,
            reactions: payload.reactions,
          });
          syncMessages();
          onReactionUpdated?.(payload.messageId, payload.reactions);
        }
      }

      // 4. Presence Update
      else if (payload.type === 'presence') {
        if (payload.room === roomSlug) {
          setOnlineCount(payload.count);
        }
      }

      // 5. Batched Typing State Update
      else if (payload.type === 'typing_state') {
        if (payload.room === roomSlug) {
          // Filter out currentUser from displayed typing handles
          const filteredHandles = payload.handles.filter((h) => !user || h !== user.handle);
          const filteredCount = user && payload.handles.includes(user.handle) ? Math.max(0, payload.count - 1) : payload.count;
          setTypingState({ handles: filteredHandles, count: filteredCount });
        }
      }

      // 6. Error handling for pending messages
      else if (payload.type === 'error') {
        console.warn('[ws:error]', payload.message);
      }
    };

    // Reference-counted subscription to room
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

  // Emit typing with leading-edge 3000ms throttle & 6s inactivity stop
  const emitTyping = useCallback(() => {
    if (typeof document !== 'undefined' && document.hidden) return;

    const now = Date.now();
    if (now - lastTypingEmitRef.current >= 3000) {
      lastTypingEmitRef.current = now;
      wsManager.send({
        type: 'typing',
        room: roomSlug,
      });
    }

    // Reset 6s inactivity timeout to automatically emit typing_stop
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

  // Optimistic Message Sender with Client Idempotency UUID
  const sendMessage = useCallback(
    (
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

      // Add to pending map
      pendingMapRef.current.set(clientMsgId, optimisticMsg);
      syncMessages();

      // Dispatch WS event
      wsManager.send({
        type: 'send',
        room: roomSlug,
        body: body.trim(),
        replyToId: replyTo?.id || null,
        clientMsgId,
        tempId: clientMsgId,
      });

      // Parallel resilient HTTP fallback to guarantee delivery
      fetch(`/api/rooms/${roomSlug}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          body: body.trim(),
          replyToId: replyTo?.id || null,
          clientMsgId,
          tempId: clientMsgId,
        }),
      })
        .then(async (res) => {
          if (!res.ok) {
            const errJson = await res.json().catch(() => ({}));
            throw new Error(errJson.error || 'Failed to send message');
          }
          return res.json();
        })
        .then((data) => {
          if (data.ok && data.message) {
            pendingMapRef.current.delete(clientMsgId);
            const t = pendingTimeoutsRef.current.get(clientMsgId);
            if (t) {
              clearTimeout(t);
              pendingTimeoutsRef.current.delete(clientMsgId);
            }
            serverMapRef.current.set(data.message.id, {
              ...data.message,
              mine: true,
              isOptimistic: false,
              failed: false,
            });
            syncMessages();
          }
        })
        .catch(() => {
          // Timeout below will mark failed if WS also did not deliver
        });

      // 8s optimistic timeout fallback
      const timeoutId = setTimeout(() => {
        if (pendingMapRef.current.has(clientMsgId)) {
          const failedMsg = pendingMapRef.current.get(clientMsgId)!;
          pendingMapRef.current.set(clientMsgId, { ...failedMsg, failed: true });
          syncMessages();
        }
      }, 8000);

      pendingTimeoutsRef.current.set(clientMsgId, timeoutId);
    },
    [roomSlug, user, syncMessages, emitTypingStop],
  );

  // Retry failed optimistic message
  const retryMessage = useCallback(
    (msg: OptimisticChatMessage) => {
      if (!msg.clientMsgId) return;
      sendMessage(msg.body, msg.replyTo, msg.clientMsgId);
    },
    [sendMessage],
  );

  // Toggle reaction on a message
  const toggleReaction = useCallback(
    (messageId: string, emoji: AllowedEmoji) => {
      // Optimistic reaction update
      if (serverMapRef.current.has(messageId)) {
        const msg = serverMapRef.current.get(messageId)!;
        const current = msg.reactions?.[emoji] || { count: 0, reacted: false };
        const isReacted = current.reacted;
        const newCount = isReacted ? Math.max(0, current.count - 1) : current.count + 1;

        serverMapRef.current.set(messageId, {
          ...msg,
          reactions: {
            ...msg.reactions,
            [emoji]: {
              count: newCount,
              reacted: !isReacted,
            },
          },
        });
        syncMessages();
      }

      // Dispatch WS event
      wsManager.send({
        type: 'react',
        messageId,
        emoji,
      });

      // Parallel resilient HTTP fallback to guarantee reaction persistence
      fetch(`/api/rooms/messages/${messageId}/reactions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ emoji }),
      })
        .then(async (res) => {
          if (!res.ok) return;
          const data = await res.json();
          if (data.ok && data.reactions && serverMapRef.current.has(messageId)) {
            const msg = serverMapRef.current.get(messageId)!;
            serverMapRef.current.set(messageId, {
              ...msg,
              reactions: data.reactions,
            });
            syncMessages();
          }
        })
        .catch(() => {});
    },
    [syncMessages],
  );

  return {
    isConnected,
    onlineCount,
    typingState,
    messages,
    setMessages,
    sendMessage,
    retryMessage,
    toggleReaction,
    emitTyping,
    emitTypingStop,
  };
}
