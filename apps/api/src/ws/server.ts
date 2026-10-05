import { WebSocketServer, WebSocket } from 'ws';
import type { IncomingMessage } from 'node:http';
import { parse as parseCookie } from 'cookie';
import { db } from '../db/connection.js';
import {
  sessions,
  users,
  messages,
  reactions,
  rooms,
} from '../db/schema/index.js';
import { hashSecret } from '../lib/crypto.js';
import { hub, moderateText, type HubSubscriber } from '../lib/hub.js';
import { recordMessageSent, recordReaction } from '../lib/activity-tracker.js';
import {
  wsClientEventSchema,
  type WsServerEvent,
  type ChatMessageDto,
} from '@atrifiles/shared';
import { eq, and, or } from 'drizzle-orm';

const SESSION_COOKIE_NAME = 'af_session';
const PING_INTERVAL_MS = 30000;
const CLIENT_TIMEOUT_MS = 60000;

interface AuthenticatedSocket extends WebSocket {
  isAlive: boolean;
  socketId: string;
  userId: string;
  userHandle: string;
  userRole: string;
  userStatus: string;
  activeRooms: Set<string>;
  lastPong: number;
}

export function setupWebSocketServer(server: any) {
  const wss = new WebSocketServer({ noServer: true });

  const userTypingThrottle = new Map<string, number>();

  // Heartbeat interval
  const interval = setInterval(() => {
    wss.clients.forEach((ws) => {
      const authWs = ws as AuthenticatedSocket;
      if (!authWs.isAlive || Date.now() - authWs.lastPong > CLIENT_TIMEOUT_MS) {
        authWs.terminate();
        return;
      }
      authWs.isAlive = false;
      authWs.ping();
    });
  }, PING_INTERVAL_MS);

  wss.on('close', () => {
    clearInterval(interval);
  });

  // Handle HTTP Upgrade
  server.on('upgrade', async (req: IncomingMessage, socket: any, head: Buffer) => {
    try {
      const url = new URL(req.url || '', `http://${req.headers.host || 'localhost'}`);
      if (url.pathname !== '/ws') {
        socket.destroy();
        return;
      }

      // Extract session cookie
      const cookies = parseCookie(req.headers.cookie || '');
      const rawToken = cookies[SESSION_COOKIE_NAME];

      if (!rawToken) {
        socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
        socket.destroy();
        return;
      }

      const tokenHash = hashSecret(rawToken);
      const now = new Date();

      // Look up session in PostgreSQL
      const [session] = await db
        .select({
          userId: sessions.userId,
          expiresAt: sessions.expiresAt,
          status: users.status,
          handle: users.handle,
          role: users.role,
        })
        .from(sessions)
        .innerJoin(users, eq(sessions.userId, users.id))
        .where(eq(sessions.tokenHash, tokenHash))
        .limit(1);

      if (!session || session.expiresAt < now || session.status === 'banned') {
        socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
        socket.destroy();
        return;
      }

      wss.handleUpgrade(req, socket, head, (ws) => {
        const authWs = ws as AuthenticatedSocket;
        authWs.isAlive = true;
        authWs.lastPong = Date.now();
        authWs.socketId = Math.random().toString(36).substring(2, 12);
        authWs.userId = session.userId;
        authWs.userHandle = session.handle;
        authWs.userRole = session.role;
        authWs.userStatus = session.status;
        authWs.activeRooms = new Set();
        wss.emit('connection', authWs, req);
      });
    } catch (err) {
      console.error('[ws:upgrade] Error during upgrade:', err);
      socket.destroy();
    }
  });

  // Connection Handler
  wss.on('connection', (ws: AuthenticatedSocket) => {
    const user = {
      id: ws.userId,
      handle: ws.userHandle,
      role: ws.userRole,
      status: ws.userStatus,
    };

    const sendEvent = (event: WsServerEvent) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify(event));
      }
    };

    const subscriber: HubSubscriber = {
      id: ws.socketId,
      userId: user.id,
      userHandle: user.handle,
      send: sendEvent,
    };

    ws.on('pong', () => {
      ws.isAlive = true;
      ws.lastPong = Date.now();
    });

    // Message event dispatcher
    ws.on('message', async (data: Buffer | string) => {
      try {
        const parsedJson = JSON.parse(data.toString());
        const parseResult = wsClientEventSchema.safeParse(parsedJson);

        if (!parseResult.success) {
          sendEvent({
            type: 'error',
            code: 'INVALID_EVENT',
            message: 'Event schema validation failed',
          });
          return;
        }

        const event = parseResult.data;

        // 1. PING
        if (event.type === 'ping') {
          ws.isAlive = true;
          ws.lastPong = Date.now();
          sendEvent({ type: 'pong' });
          return;
        }

        // 2. JOIN ROOM
        if (event.type === 'join') {
          ws.activeRooms.add(event.room);
          hub.join(event.room, subscriber);

          // Resolve alternate room key (slug <-> id)
          try {
            const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(event.room);
            const [roomRecord] = await db
              .select({ id: rooms.id, slug: rooms.slug })
              .from(rooms)
              .where(isUuid ? or(eq(rooms.id, event.room), eq(rooms.slug, event.room)) : eq(rooms.slug, event.room))
              .limit(1);

            if (roomRecord) {
              if (roomRecord.id && roomRecord.id !== event.room) {
                ws.activeRooms.add(roomRecord.id);
                hub.join(roomRecord.id, subscriber);
              }
              if (roomRecord.slug && roomRecord.slug !== event.room) {
                ws.activeRooms.add(roomRecord.slug);
                hub.join(roomRecord.slug, subscriber);
              }
            }
          } catch {
            // Best effort resolution
          }

          sendEvent({
            type: 'presence',
            room: event.room,
            count: hub.getOnlineCount(event.room),
          });
          return;
        }

        // 3. LEAVE ROOM
        if (event.type === 'leave') {
          ws.activeRooms.delete(event.room);
          hub.leave(event.room, subscriber.id);
          return;
        }

        // 4a. TYPING INDICATOR
        if (event.type === 'typing' || event.type === 'typing_stop') {
          const isTyping = event.type === 'typing';

          if (isTyping) {
            const typingKey = `${user.id}:${event.room}`;
            const lastTime = userTypingThrottle.get(typingKey) || 0;
            const now = Date.now();
            if (now - lastTime < 2000) {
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
            await recordReaction(user.id);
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

          // Broadcast reaction update across active subscribed rooms
          const activeRoomList = Array.from(ws.activeRooms);
          const roomToBroadcast = (event as any).room || (activeRoomList.length > 0 ? activeRoomList[0]! : 'general');

          hub.broadcast(roomToBroadcast, {
            type: 'reaction',
            messageId: event.messageId,
            reactions: summary as any,
            userId: user.id,
            userHandle: user.handle,
          });
          return;
        }

        // 5. SEND MESSAGE
        if (event.type === 'send') {
          hub.setTyping(event.room, user.handle, false);

          const clientMsgId = event.clientMsgId || event.tempId;

          // Find Room by slug or UUID
          const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(event.room);
          const [room] = await db
            .select()
            .from(rooms)
            .where(isUuid ? eq(rooms.id, event.room) : eq(rooms.slug, event.room))
            .limit(1);

          if (!room || room.isArchived) {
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

          // Text Moderation Filter (Allow media URLs)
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

          // Increment author messagesSent and activity metrics
          await recordMessageSent(user.id);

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
              .leftJoin(users, eq(messages.authorId, users.id))
              .where(eq(messages.id, replyToId))
              .limit(1);

            if (parent && parent.status === 'visible') {
              replyPreview = {
                id: parent.id.toString(),
                authorHandle: parent.authorHandle || 'Student',
                body: parent.body.length > 80 ? `${parent.body.substring(0, 77)}...` : parent.body,
              };
            }
          }

          const publicMessageDto: ChatMessageDto = {
            id: createdMsg!.id.toString(),
            roomId: room.id,
            roomSlug: room.slug,
            authorHandle: user.handle,
            authorAvatarSeed: 0,
            body: createdMsg!.body,
            replyTo: replyPreview,
            reactions: {
              heart: { count: 0, reacted: false },
              fire: { count: 0, reacted: false },
              laugh: { count: 0, reacted: false },
              eyes: { count: 0, reacted: false },
              clap: { count: 0, reacted: false },
              skull: { count: 0, reacted: false },
            },
            status: createdMsg!.status,
            mine: false,
            createdAt: createdMsg!.createdAt.toISOString(),
            clientMsgId,
          };

          // Broadcast to everyone in room
          hub.broadcast(room.slug, {
            type: 'message',
            message: publicMessageDto,
          });
        }
      } catch (err: any) {
        console.error('[ws:message] Unhandled message error:', err);
        sendEvent({
          type: 'error',
          code: 'SERVER_ERROR',
          message: 'Internal server error processing event',
        });
      }
    });

    // Cleanup on socket close
    ws.on('close', () => {
      hub.leaveAll(subscriber.id);
    });
  });

  return wss;
}
