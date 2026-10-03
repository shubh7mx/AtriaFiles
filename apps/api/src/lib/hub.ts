import type { WsServerEvent } from '@atrifiles/shared';

export interface HubSubscriber {
  id: string;
  userId: string;
  userHandle: string;
  send: (event: WsServerEvent) => void;
}

export interface PubSubHub {
  join(roomSlug: string, subscriber: HubSubscriber): void;
  leave(roomSlug: string, subscriberId: string): void;
  leaveAll(subscriberId: string): void;
  broadcast(roomSlug: string, event: WsServerEvent, filter?: (sub: HubSubscriber) => boolean): void;
  broadcastGlobal(event: WsServerEvent): void;
  getOnlineCount(roomSlug: string): number;
  getTotalOnlineCount(): number;
  getAllOnlineCounts(): Record<string, number>;
  setTyping(roomSlug: string, userHandle: string, isTyping: boolean): void;
}

/**
 * In-memory Pub/Sub and Presence Hub.
 * Architected behind a clean interface so Redis Pub/Sub can be substituted seamlessly.
 */
export class InMemoryHub implements PubSubHub {
  // roomSlug -> Map<subscriberId, HubSubscriber>
  private rooms = new Map<string, Map<string, HubSubscriber>>();

  // subscriberId -> Set<roomSlug>
  private subscriberRooms = new Map<string, Set<string>>();

  // all connected sockets: subscriberId -> HubSubscriber
  private allSubscribers = new Map<string, HubSubscriber>();

  // roomSlug -> Map<userHandle, expiresAt>
  private typingMap = new Map<string, Map<string, number>>();

  // roomSlug -> last broadcast timestamp
  private typingThrottle = new Map<string, number>();
  private typingTimer = new Map<string, NodeJS.Timeout>();

  join(roomSlug: string, subscriber: HubSubscriber): void {
    if (!this.rooms.has(roomSlug)) {
      this.rooms.set(roomSlug, new Map());
    }
    const room = this.rooms.get(roomSlug)!;
    room.set(subscriber.id, subscriber);
    this.allSubscribers.set(subscriber.id, subscriber);

    if (!this.subscriberRooms.has(subscriber.id)) {
      this.subscriberRooms.set(subscriber.id, new Set());
    }
    this.subscriberRooms.get(subscriber.id)!.add(roomSlug);

    // Broadcast presence update to room
    this.broadcast(roomSlug, {
      type: 'presence',
      room: roomSlug,
      count: room.size,
    });
  }

  leave(roomSlug: string, subscriberId: string): void {
    const room = this.rooms.get(roomSlug);
    if (room) {
      const sub = room.get(subscriberId);
      if (sub) {
        this.setTyping(roomSlug, sub.userHandle, false);
      }
      room.delete(subscriberId);
      if (room.size === 0) {
        this.rooms.delete(roomSlug);
        this.typingMap.delete(roomSlug);
      } else {
        this.broadcast(roomSlug, {
          type: 'presence',
          room: roomSlug,
          count: room.size,
        });
      }
    }

    const subs = this.subscriberRooms.get(subscriberId);
    if (subs) {
      subs.delete(roomSlug);
      if (subs.size === 0) {
        this.subscriberRooms.delete(subscriberId);
        this.allSubscribers.delete(subscriberId);
      }
    }
  }

  leaveAll(subscriberId: string): void {
    const roomsToLeave = this.subscriberRooms.get(subscriberId);
    if (roomsToLeave) {
      for (const roomSlug of roomsToLeave) {
        const room = this.rooms.get(roomSlug);
        if (room) {
          const sub = room.get(subscriberId);
          if (sub) {
            this.setTyping(roomSlug, sub.userHandle, false);
          }
          room.delete(subscriberId);
          if (room.size === 0) {
            this.rooms.delete(roomSlug);
            this.typingMap.delete(roomSlug);
          } else {
            this.broadcast(roomSlug, {
              type: 'presence',
              room: roomSlug,
              count: room.size,
            });
          }
        }
      }
      this.subscriberRooms.delete(subscriberId);
    }
    this.allSubscribers.delete(subscriberId);
  }

  broadcast(roomSlug: string, event: WsServerEvent, filter?: (sub: HubSubscriber) => boolean): void {
    const room = this.rooms.get(roomSlug);
    if (!room) return;

    for (const sub of room.values()) {
      if (!filter || filter(sub)) {
        try {
          sub.send(event);
        } catch {
          // Catch closed socket
        }
      }
    }
  }

  broadcastGlobal(event: WsServerEvent): void {
    for (const sub of this.allSubscribers.values()) {
      try {
        sub.send(event);
      } catch {
        // Catch closed socket
      }
    }
  }

  getOnlineCount(roomSlug: string): number {
    return this.rooms.get(roomSlug)?.size ?? 0;
  }

  getTotalOnlineCount(): number {
    return this.allSubscribers.size;
  }

  getAllOnlineCounts(): Record<string, number> {
    const counts: Record<string, number> = {};
    for (const [slug, map] of this.rooms.entries()) {
      counts[slug] = map.size;
    }
    return counts;
  }

  setTyping(roomSlug: string, userHandle: string, isTyping: boolean): void {
    if (!this.typingMap.has(roomSlug)) {
      this.typingMap.set(roomSlug, new Map());
    }
    const typers = this.typingMap.get(roomSlug)!;

    if (isTyping) {
      typers.set(userHandle, Date.now() + 5000);
    } else {
      typers.delete(userHandle);
    }

    this.scheduleTypingBroadcast(roomSlug);
  }

  private scheduleTypingBroadcast(roomSlug: string): void {
    const lastBroadcast = this.typingThrottle.get(roomSlug) || 0;
    const now = Date.now();
    const elapsed = now - lastBroadcast;

    if (elapsed >= 1000) {
      this.flushTypingState(roomSlug);
    } else {
      if (!this.typingTimer.has(roomSlug)) {
        const timer = setTimeout(() => {
          this.typingTimer.delete(roomSlug);
          this.flushTypingState(roomSlug);
        }, 1000 - elapsed);
        this.typingTimer.set(roomSlug, timer);
      }
    }
  }

  private flushTypingState(roomSlug: string): void {
    this.typingThrottle.set(roomSlug, Date.now());
    const typers = this.typingMap.get(roomSlug);
    if (!typers) return;

    const now = Date.now();
    // Purge expired typers
    for (const [handle, expiresAt] of typers.entries()) {
      if (expiresAt <= now) {
        typers.delete(handle);
      }
    }

    const activeHandles = Array.from(typers.keys());
    const onlineCount = this.getOnlineCount(roomSlug);

    // If more than 50 members online, send count only
    const handlesToSend = onlineCount > 50 ? [] : activeHandles.slice(0, 3);

    this.broadcast(roomSlug, {
      type: 'typing_state',
      room: roomSlug,
      handles: handlesToSend,
      count: activeHandles.length,
    });
  }
}

export const hub = new InMemoryHub();
export { moderateText } from './moderation.js';
