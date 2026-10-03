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
  const [typingUsers, setTypingUsers] = useState<string[]>([]);
  const typingTimeoutsRef = useRef<Map<string, number>>(new Map());

  // Deduplication Stores
  const serverMapRef = useRef<Map<string, OptimisticChatMessage>>(new Map());
  const pendingMapRef = useRef<Map<string, OptimisticChatMessage>>(new Map());
  const pendingTimeoutsRef = useRef<Map<string, number>>(new Map());

  const [messages, setMessagesState] = useState<OptimisticChatMessage[]>([]);

  // Sync connection state from Singleton WsManager
  useEffect(() => {
    return wsManager.onConnectionChange((connected) => {
      setIsConnected(connected);
    });
  }, []);

  // Update messages state helper
  const syncMessages = useCallback(() => {
    const combined = reconcileMessages(serverMapRef.current, pendingMapRef.current);
    setMessagesState(combined);
  }, []);

  // Set messages from initial history query or REST response with strict deduplication
  const setMessages = useCallback(
    (newMessages: OptimisticChatMessage[] | ((prev: OptimisticChatMessage[]) => OptimisticChatMessage[])) => {
      if (typeof newMessages === 'function') {
        const computed = newMessages(reconcileMessages(serverMapRef.current, pendingMapRef.current));
        serverMapRef.current.clear();
        for (const msg of computed) {
          if (msg.isOptimistic && msg.clientMsgId) {
            pendingMapRef.current.set(msg.clientMsgId, msg);
          } else {
            serverMapRef.current.set(msg.id, msg);
          }
        }
      } else {
        for (const msg of newMessages) {
          if (msg.isOptimistic && msg.clientMsgId) {
            pendingMapRef.current.set(msg.clientMsgId, msg);
          } else {
            serverMapRef.current.set(msg.id, msg);
            // If server confirmed message with clientMsgId, remove from pending
            if (msg.clientMsgId && pendingMapRef.current.has(msg.clientMsgId)) {
              pendingMapRef.current.delete(msg.clientMsgId);
              const timeout = pendingTimeoutsRef.current.get(msg.clientMsgId);
              if (timeout) {
                clearTimeout(timeout);
                pendingTimeoutsRef.current.delete(msg.clientMsgId);
              }
            }
          }
        }
      }
      syncMessages();
    },
    [syncMessages],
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

          const confirmed: OptimisticChatMessage = {
            ...pending,
            id: payload.messageId,
            isOptimistic: false,
            failed: false,
          };
          serverMapRef.current.set(payload.messageId, confirmed);
          syncMessages();
        }
      }

      // 3. Reaction Updated
      else if (payload.type === 'reaction') {
        if (serverMapRef.current.has(payload.messageId)) {
          const existing = serverMapRef.current.get(payload.messageId)!;
          serverMapRef.current.set(payload.messageId, {
            ...existing,
            reactions: payload.reactions,
          });
          syncMessages();
        }
        onReactionUpdated?.(payload.messageId, payload.reactions);
      }

      // 4. Presence Count
      else if (payload.type === 'presence') {
        if (payload.room === roomSlug) {
          setOnlineCount(payload.count);
        }
      }

      // 5. Typing Indicators
      else if (payload.type === 'typing') {
        if (payload.room === roomSlug && payload.handle !== user?.handle) {
          const handle = payload.handle;
          setTypingUsers((prev) => (prev.includes(handle) ? prev : [...prev, handle]));

          if (typingTimeoutsRef.current.has(handle)) {
            window.clearTimeout(typingTimeoutsRef.current.get(handle));
          }

          const timeoutId = window.setTimeout(() => {
            setTypingUsers((prev) => prev.filter((h) => h !== handle));
            typingTimeoutsRef.current.delete(handle);
          }, 3000);

          typingTimeoutsRef.current.set(handle, timeoutId);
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
      typingTimeoutsRef.current.forEach((t) => clearTimeout(t));
      typingTimeoutsRef.current.clear();
    };
  }, []);

  // Optimistic Message Sender with Client Idempotency UUID
  const sendMessage = useCallback(
    (
      body: string,
      replyTo?: { id: string; authorHandle: string; body: string } | null,
      existingClientMsgId?: string,
    ) => {
      if (!body.trim() || !user) return;

      const clientMsgId = existingClientMsgId || (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `cmsg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);

      const optimisticMsg: OptimisticChatMessage = {
        id: clientMsgId,
        clientMsgId,
        tempId: clientMsgId,
        roomId: '',
        roomSlug,
        authorHandle: user.handle,
        authorAvatarSeed: user.avatarSeed ?? 0,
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

      // Dispatch via WsManager
      const sent = wsManager.send({
        type: 'send',
        room: roomSlug,
        body: body.trim(),
        replyToId: replyTo?.id || undefined,
        tempId: clientMsgId,
        clientMsgId,
      });

      // Set fallback timeout: If no ACK or broadcast after 10 seconds, mark as failed
      if (pendingTimeoutsRef.current.has(clientMsgId)) {
        clearTimeout(pendingTimeoutsRef.current.get(clientMsgId));
      }

      const timeoutId = window.setTimeout(() => {
        if (pendingMapRef.current.has(clientMsgId)) {
          const failedMsg = pendingMapRef.current.get(clientMsgId)!;
          pendingMapRef.current.set(clientMsgId, {
            ...failedMsg,
            failed: true,
            isOptimistic: false,
          });
          syncMessages();
        }
      }, 10000);

      pendingTimeoutsRef.current.set(clientMsgId, timeoutId);

      if (!sent) {
        // WebSocket not open yet, fallback to REST post
        fetch(`/api/rooms/${roomSlug}/messages`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            body: body.trim(),
            replyToId: replyTo?.id || undefined,
            tempId: clientMsgId,
            clientMsgId,
          }),
        })
          .then((res) => res.json())
          .then((data) => {
            if (data.ok && data.message) {
              pendingMapRef.current.delete(clientMsgId);
              clearTimeout(timeoutId);
              serverMapRef.current.set(data.message.id, {
                ...data.message,
                mine: true,
                isOptimistic: false,
                failed: false,
              });
              syncMessages();
            } else {
              if (pendingMapRef.current.has(clientMsgId)) {
                pendingMapRef.current.set(clientMsgId, {
                  ...optimisticMsg,
                  failed: true,
                  isOptimistic: false,
                });
                syncMessages();
              }
            }
          })
          .catch(() => {
            if (pendingMapRef.current.has(clientMsgId)) {
              pendingMapRef.current.set(clientMsgId, {
                ...optimisticMsg,
                failed: true,
                isOptimistic: false,
              });
              syncMessages();
            }
          });
      }
    },
    [user, roomSlug, syncMessages],
  );

  // Retry sending a failed message with the EXACT SAME clientMsgId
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
    },
    [syncMessages],
  );

  // Send typing indicator
  const sendTyping = useCallback(() => {
    wsManager.send({
      type: 'typing',
      room: roomSlug,
    });
  }, [roomSlug]);

  return {
    isConnected,
    onlineCount,
    typingUsers,
    messages,
    setMessages,
    sendMessage,
    retryMessage,
    toggleReaction,
    sendTyping,
  };
}
