import { WebSocketServer, WebSocket } from 'ws';
import type { IncomingMessage } from 'node:http';
import type { Duplex } from 'node:stream';
import {
  wsClientEventSchema,
  type WsServerEvent,
} from '@atrifiles/shared';
import { db } from '../db/connection.js';
import {
  users,
  sessions,
  rooms,
  roomMembers,
  messages,
  reactions,
} from '../db/schema/index.js';
import { eq, and, sql } from 'drizzle-orm';
import { hub, moderateText } from '../lib/hub.js';
import { hashSecret } from '../lib/crypto.js';
import { SESSION_COOKIE_NAME } from '../middlewares/auth.js';
import { env } from '../config.js';

interface AuthenticatedUser {
  id: string;
  handle: string;
  avatarConfig?: unknown;
  role: 'member' | 'mod' | 'admin';
  status: 'active' | 'shadow_banned' | 'banned';
}

// Connection tracking map: userId -> count (Max 10 per user)
const userConnectionCounts = new Map<string, number>();
const userTypingThrottle = new Map<string, number>(); // "userId:room" -> lastTime
const MAX_CONNECTIONS_PER_USER = 10;
const MAX_WS_MESSAGE_SIZE = 32 * 1024; // 32KB payload cap

/**
 * Authenticates the upgrade request via httpOnly cookie.
 */
async function authenticateUpgrade(req: IncomingMessage): Promise<AuthenticatedUser | null> {
  const cookieHeader = req.headers.cookie;
  if (!cookieHeader) return null;

  const match = cookieHeader.match(new RegExp(`(?:^|;\\s*)${SESSION_COOKIE_NAME}=([^;]+)`));
  if (!match || !match[1]) return null;

  const rawToken = decodeURIComponent(match[1]);
  const tokenHash = hashSecret(rawToken);

  const [result] = await db
    .select({
      user: users,
      session: sessions,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(and(eq(sessions.tokenHash, tokenHash), sql`${sessions.expiresAt} > CURRENT_TIMESTAMP`))
    .limit(1);

  if (!result || !result.user) return null;
  const user = result.user;

  if (user.status === 'banned') return null;

  return {
    id: user.id,
    handle: user.handle,
    avatarConfig: user.avatarConfig,
    role: user.role,
    status: user.status,
  };
}

export interface HttpServerLike {
  on(event: 'upgrade', listener: (req: IncomingMessage, socket: Duplex, head: Buffer) => void): this;
  on(event: string, listener: (...args: unknown[]) => void): this;
}

/**
 * Sets up WebSocket Server handling /ws path with strict size caps, connection limits, and idempotency.
 */
export function setupWebSocketServer(server: HttpServerLike) {
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: MAX_WS_MESSAGE_SIZE,
  });

  server.on('upgrade', async (req: IncomingMessage, socket: Duplex, head: Buffer) => {
    const url = new URL(req.url || '', `http://${req.headers.host || 'localhost'}`);

    if (url.pathname !== '/ws') {
      return;
    }

    // Origin header check on WebSocket upgrade
    const origin = req.headers.origin;
    if (origin) {
      const cleanOrigin = origin.replace(/\/+$/, '');
      if (!env.ALLOWED_ORIGINS.includes(cleanOrigin) && cleanOrigin !== env.WEB_ORIGIN) {
        socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
        socket.destroy();
        return;
      }
    }

    try {
      const user = await authenticateUpgrade(req);

      if (!user) {
        socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
        socket.destroy();
        return;
      }

      const activeCount = userConnectionCounts.get(user.id) || 0;
      if (activeCount >= MAX_CONNECTIONS_PER_USER) {
        socket.write('HTTP/1.1 429 Too Many Requests\r\n\r\n');
        socket.destroy();
        return;
      }

      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit('connection', ws, req, user);
      });
    } catch {
      socket.write('HTTP/1.1 500 Internal Server Error\r\n\r\n');
      socket.destroy();
    }
  });

  wss.on('connection', (ws: WebSocket, req: IncomingMessage, user: AuthenticatedUser) => {
    console.log(`[ws:connect] Client connected for @${user.handle} (${user.id}) from ${req.headers.origin || 'unknown'}`);
    // Increment connection count
    const count = (userConnectionCounts.get(user.id) || 0) + 1;
    userConnectionCounts.set(user.id, count);

    // Warning if user opens more than 3 sockets
    if (count > 3) {
      console.warn(`[ws:warning] User @${user.handle} (${user.id}) opened ${count} active WebSocket connections`);
    }

    let isAlive = true;
    const subId = `sub_${user.id}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const joinedRooms = new Set<string>();

    const sendEvent = (event: WsServerEvent) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify(event));
      }
    };

    const subscriber = {
      id: subId,
      userId: user.id,
      userHandle: user.handle,
      send: sendEvent,
    };

    const cleanupConnection = () => {
      hub.leaveAll(subId);
      joinedRooms.clear();
      const current = userConnectionCounts.get(user.id) || 1;
      if (current <= 1) {
        userConnectionCounts.delete(user.id);
      } else {
        userConnectionCounts.set(user.id, current - 1);
      }
    };

    // Heartbeat setup: ping/pong every 25s
    ws.on('pong', () => {
      isAlive = true;
    });

    const pingInterval = setInterval(() => {
      if (!isAlive) {
        clearInterval(pingInterval);
        cleanupConnection();
        ws.terminate();
        return;
      }
      isAlive = false;
      ws.ping();
    }, 25000);

    ws.on('close', () => {
      clearInterval(pingInterval);
      cleanupConnection();
    });

    ws.on('message', async (data) => {
      try {
        if (data.toString().length > MAX_WS_MESSAGE_SIZE) {
          sendEvent({
            type: 'error',
            code: 'PAYLOAD_TOO_LARGE',
            message: 'WebSocket message exceeded 32KB cap',
          });
          return;
        }

        const rawJson = JSON.parse(data.toString());
        const parsed = wsClientEventSchema.safeParse(rawJson);

        if (!parsed.success) {
          sendEvent({
            type: 'error',
            code: 'INVALID_EVENT',
            message: 'Malformed event payload',
          });
          return;
        }

        const event = parsed.data;

        // 1. PING
        if (event.type === 'ping') {
          sendEvent({ type: 'pong' });
          return;
        }

        // 2. JOIN ROOM (Idempotent check)
        if (event.type === 'join') {
          if (joinedRooms.has(event.room)) {
            // Already joined this room on this socket - idempotent no-op
            return;
          }

          const [room] = await db
            .select()
            .from(rooms)
            .where(eq(rooms.slug, event.room))
            .limit(1);

          if (!room) {
            sendEvent({
              type: 'error',
              code: 'ROOM_NOT_FOUND',
              message: `Room #${event.room} not found`,
            });
            return;
          }

          // Private / DM / Collab Thread Authorization
          if (room.type === 'dm' || room.type === 'collab_thread') {
            const [membership] = await db
              .select()
              .from(roomMembers)
              .where(and(eq(roomMembers.roomId, room.id), eq(roomMembers.userId, user.id)))
              .limit(1);

            if (!membership) {
              sendEvent({
                type: 'error',
                code: 'FORBIDDEN',
                message: 'You are not authorized to join this private room',
              });
              return;
            }
          }

          hub.join(event.room, subscriber);
          joinedRooms.add(event.room);
          return;
        }

        // 3. LEAVE ROOM
        if (event.type === 'leave') {
          hub.leave(event.room, subId);
          joinedRooms.delete(event.room);
          return;
        }

        // 4. TYPING / TYPING_STOP EVENT (Rate-limited, never persisted)
        if (event.type === 'typing' || event.type === 'typing_stop') {
          if (user.status === 'banned' || user.status === 'shadow_banned') return;
          if (!joinedRooms.has(event.room)) return;

          const isTyping = event.type === 'typing';

          if (isTyping) {
            const typingKey = `${user.id}:${event.room}`;
            const lastTime = userTypingThrottle.get(typingKey) || 0;
            const now = Date.now();
            if (now - lastTime < 2000) {
              // Rate limited to 1 per 2s (excess dropped silently)
              return;
            }
            userTypingThrottle.set(typingKey, now);
          }

          hub.setTyping(event.room, user.handle, isTyping);
          return;
        }

        // 4b. REACTION TOGGLE
        if (event.type === 'react') {
          if (user.status === 'banned') return;

          const existing = await db
            .select()
            .from(reactions)
            .where(
              and(
                eq(reactions.userId, user.id),
                eq(reactions.targetType, 'message'),
                eq(reactions.targetId, event.messageId),
                eq(reactions.emoji, event.emoji),
              ),
            )
            .limit(1);

          if (existing.length > 0 && existing[0]) {
            await db.delete(reactions).where(eq(reactions.id, existing[0].id));
          } else {
            await db.insert(reactions).values({
              userId: user.id,
              targetType: 'message',
              targetId: event.messageId,
              emoji: event.emoji,
            });
          }

          // Compute updated reactions summary for message
          const allTargetReactions = await db
            .select({
              emoji: reactions.emoji,
              userId: reactions.userId,
            })
            .from(reactions)
            .where(and(eq(reactions.targetType, 'message'), eq(reactions.targetId, event.messageId)));

          const summary: Record<string, { count: number; reacted: boolean }> = {
            heart: { count: 0, reacted: false },
            fire: { count: 0, reacted: false },
            laugh: { count: 0, reacted: false },
            eyes: { count: 0, reacted: false },
            clap: { count: 0, reacted: false },
            skull: { count: 0, reacted: false },
          };

          for (const r of allTargetReactions) {
            if (summary[r.emoji]) {
              summary[r.emoji]!.count += 1;
              if (r.userId === user.id) {
                summary[r.emoji]!.reacted = true;
              }
            }
          }

          // Broadcast reaction update across room
          const [msgRecord] = await db
            .select({ roomId: messages.roomId })
            .from(messages)
            .where(eq(messages.id, BigInt(event.messageId)))
            .limit(1);

          if (msgRecord) {
            const [roomRecord] = await db
              .select({ slug: rooms.slug })
              .from(rooms)
              .where(eq(rooms.id, msgRecord.roomId))
              .limit(1);

            if (roomRecord) {
              hub.broadcast(roomRecord.slug, {
                type: 'reaction',
                messageId: event.messageId,
                reactions: summary as any,
              });
            }
          }
          return;
        }

        // 5. SEND MESSAGE (Client Idempotency + Duplicate suppression)
        if (event.type === 'send') {
          hub.setTyping(event.room, user.handle, false);
          const clientMsgId = event.clientMsgId || event.tempId;

          const [room] = await db
            .select()
            .from(rooms)
            .where(eq(rooms.slug, event.room))
            .limit(1);

          if (!room) {
            sendEvent({
              type: 'error',
              code: 'ROOM_NOT_FOUND',
              message: `Room #${event.room} not found`,
            });
            return;
          }

          if (room.isLocked) {
            sendEvent({
              type: 'error',
              code: 'ROOM_LOCKED',
              message: 'This room is currently read-only',
            });
            return;
          }

          // Check private membership
          if (room.type === 'dm' || room.type === 'collab_thread') {
            const [membership] = await db
              .select()
              .from(roomMembers)
              .where(and(eq(roomMembers.roomId, room.id), eq(roomMembers.userId, user.id)))
              .limit(1);

            if (!membership) {
              sendEvent({
                type: 'error',
                code: 'FORBIDDEN',
                message: 'You are not a member of this private conversation',
              });
              return;
            }
          }

          // Check if message with this clientMsgId was already processed for this user (Idempotent repeat)
          if (clientMsgId) {
            const [existing] = await db
              .select()
              .from(messages)
              .where(and(eq(messages.authorId, user.id), eq(messages.clientMsgId, clientMsgId)))
              .limit(1);

            if (existing) {
              // Return ACK for existing message
              sendEvent({
                type: 'ack',
                clientMsgId,
                tempId: event.tempId,
                messageId: existing.id.toString(),
                status: 'ok',
              });
              return;
            }
          }

          // Text Moderation Filter
          const modResult = await moderateText(event.body);

          if (!modResult.allowed) {
            sendEvent({
              type: 'error',
              code: 'MODERATION_BLOCKED',
              message: modResult.reason || 'Message violates campus community guidelines',
            });
            return;
          }

          const replyToId = event.replyToId ? BigInt(event.replyToId) : null;

          // Insert Message with clientMsgId
          const [createdMsg] = await db
            .insert(messages)
            .values({
              roomId: room.id,
              authorId: user.id,
              body: event.body.trim(),
              replyToId: replyToId ?? undefined,
              clientMsgId: clientMsgId,
              status: user.status === 'shadow_banned' ? 'hidden' : 'visible',
            })
            .returning();

          // Send ACK immediately to author socket
          sendEvent({
            type: 'ack',
            clientMsgId,
            tempId: event.tempId,
            messageId: createdMsg!.id.toString(),
            status: 'ok',
          });

          // Look up reply-to preview if valid parent exists
          let replyPreview: { id: string; authorHandle: string; body: string } | null = null;
          if (replyToId && replyToId !== createdMsg!.id) {
            const [parent] = await db
              .select({
                id: messages.id,
                body: messages.body,
                status: messages.status,
                authorHandle: users.handle,
              })
              .from(messages)
              .innerJoin(users, eq(messages.authorId, users.id))
              .where(eq(messages.id, replyToId))
              .limit(1);

            if (parent) {
              replyPreview = {
                id: String(parent.id),
                authorHandle: parent.authorHandle,
                body: parent.status === 'visible' ? parent.body.slice(0, 120) : '[Hidden]',
              };
            }
          }

          // Broadcast to all room subscribers
          hub.broadcast(event.room, {
            type: 'message',
            message: {
              id: createdMsg!.id.toString(),
              roomId: room.id,
              roomSlug: room.slug,
              authorHandle: user.handle,
              authorAvatarSeed: 0,
              body: createdMsg!.body,
              replyTo: replyPreview || undefined,
              createdAt: createdMsg!.createdAt.toISOString(),
              status: createdMsg!.status,
              mine: false,
              clientMsgId,
              reactions: {
                heart: { count: 0, reacted: false },
                fire: { count: 0, reacted: false },
                laugh: { count: 0, reacted: false },
                eyes: { count: 0, reacted: false },
                clap: { count: 0, reacted: false },
                skull: { count: 0, reacted: false },
              },
            },
          });
        }
      } catch (_err) {
        sendEvent({
          type: 'error',
          code: 'INTERNAL_ERROR',
          message: 'An error occurred while processing WebSocket event',
        });
      }
    });
  });

  return wss;
}
