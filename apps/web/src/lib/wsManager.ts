import type { WsClientEvent, WsServerEvent } from '@atrifiles/shared';

type EventHandler = (event: WsServerEvent) => void;

/**
 * Robust Singleton WebSocket Connection Manager outside React component lifecycle.
 * Features:
 * - Singleton connection across React StrictMode remounts.
 * - Reference-counted room subscriptions (every subscribe has matching unsubscribe).
 * - Automatic exponential-backoff reconnect with jitter.
 * - Idempotent room joins.
 */
class WsManager {
  private ws: WebSocket | null = null;
  private isConnected = false;
  private attemptCount = 0;
  private reconnectTimeout: number | null = null;
  private roomSubscriptions = new Map<string, Set<EventHandler>>();
  private globalHandlers = new Set<EventHandler>();
  private connectionListeners = new Set<(connected: boolean) => void>();
  private joinedRooms = new Set<string>();

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => this.reconnect());
    }
  }

  public getConnected(): boolean {
    return this.isConnected;
  }

  public onConnectionChange(listener: (connected: boolean) => void): () => void {
    this.connectionListeners.add(listener);
    listener(this.isConnected);
    return () => {
      this.connectionListeners.delete(listener);
    };
  }

  public connect(): void {
    if (typeof window === 'undefined') return;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws`;

    try {
      this.ws = new WebSocket(wsUrl);

      this.ws.onopen = () => {
        this.isConnected = true;
        this.attemptCount = 0;
        this.notifyConnection(true);

        // Re-join all currently subscribed rooms
        for (const room of this.roomSubscriptions.keys()) {
          this.send({ type: 'join', room });
          this.joinedRooms.add(room);
        }
      };

      this.ws.onmessage = (raw) => {
        try {
          const event: WsServerEvent = JSON.parse(raw.data);
          this.distributeEvent(event);
        } catch (err) {
          console.error('[WsManager] Malformed event frame:', err);
        }
      };

      this.ws.onclose = () => {
        this.isConnected = false;
        this.joinedRooms.clear();
        this.notifyConnection(false);
        this.scheduleReconnect();
      };

      this.ws.onerror = () => {
        if (this.ws) {
          this.ws.close();
        }
      };
    } catch {
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
    }
    const baseDelay = 1000;
    const maxDelay = 12000;
    const delay = Math.min(maxDelay, baseDelay * 2 ** this.attemptCount + Math.random() * 800);
    this.attemptCount++;

    this.reconnectTimeout = window.setTimeout(() => {
      this.connect();
    }, delay);
  }

  public reconnect(): void {
    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
      this.reconnectTimeout = null;
    }
    if (this.ws) {
      this.ws.close();
    }
    this.attemptCount = 0;
    this.connect();
  }

  public send(event: WsClientEvent): boolean {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(event));
      return true;
    }
    return false;
  }

  public subscribeRoom(room: string, handler: EventHandler): () => void {
    if (!this.roomSubscriptions.has(room)) {
      this.roomSubscriptions.set(room, new Set());
    }

    const handlers = this.roomSubscriptions.get(room)!;
    handlers.add(handler);

    // Join room if first subscriber and connected
    if (handlers.size === 1 && this.isConnected && !this.joinedRooms.has(room)) {
      this.send({ type: 'join', room });
      this.joinedRooms.add(room);
    } else if (!this.isConnected) {
      this.connect();
    }

    // Matching cleanup on unsubscribe
    return () => {
      handlers.delete(handler);
      if (handlers.size === 0) {
        this.roomSubscriptions.delete(room);
        this.joinedRooms.delete(room);
        if (this.isConnected) {
          this.send({ type: 'leave', room });
        }
      }
    };
  }

  public subscribeGlobal(handler: EventHandler): () => void {
    this.globalHandlers.add(handler);
    if (!this.isConnected) {
      this.connect();
    }
    return () => {
      this.globalHandlers.delete(handler);
    };
  }

  private notifyConnection(connected: boolean): void {
    this.connectionListeners.forEach((listener) => {
      try {
        listener(connected);
      } catch (err) {
        console.error('[WsManager] Connection listener threw:', err);
      }
    });
  }

  private distributeEvent(event: WsServerEvent): void {
    this.globalHandlers.forEach((handler) => {
      try {
        handler(event);
      } catch (err) {
        console.error('[WsManager] Global handler threw:', err);
      }
    });

    let targetRoom: string | null = null;
    let targetRoomId: string | null = null;
    if (event.type === 'message') {
      targetRoom = event.message.roomSlug || null;
      targetRoomId = event.message.roomId || null;
    } else if (event.type === 'presence' || event.type === 'typing' || event.type === 'reaction') {
      targetRoom = (event as any).room || null;
    }

    const matchedHandlers = new Set<EventHandler>();

    if (targetRoom && this.roomSubscriptions.has(targetRoom)) {
      this.roomSubscriptions.get(targetRoom)!.forEach((h) => matchedHandlers.add(h));
    }
    if (targetRoomId && this.roomSubscriptions.has(targetRoomId)) {
      this.roomSubscriptions.get(targetRoomId)!.forEach((h) => matchedHandlers.add(h));
    }

    if (matchedHandlers.size > 0) {
      matchedHandlers.forEach((handler) => {
        try {
          handler(event);
        } catch (err) {
          console.error('[WsManager] Room handler threw:', err);
        }
      });
    } else if (!targetRoom && !targetRoomId) {
      // Broadcast events without target room to all active room handlers
      this.roomSubscriptions.forEach((handlers) => {
        handlers.forEach((handler) => {
          try {
            handler(event);
          } catch (err) {
            console.error('[WsManager] Distribute threw:', err);
          }
        });
      });
    }
  }
}

export const wsManager = new WsManager();
