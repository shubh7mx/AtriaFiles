import { useState, useEffect } from 'react';

export type ConnectionState = 'connecting' | 'online' | 'reconnecting' | 'offline';

export class ConnectionStateMachine {
  private state: ConnectionState = 'connecting';
  private listeners = new Set<(state: ConnectionState) => void>();
  private reconnectingTimer: number | null = null;
  private backOnlineTimer: number | null = null;
  private isRecovered = false;

  constructor(initialConnected = false) {
    this.state = initialConnected ? 'online' : 'connecting';
  }

  public getState(): ConnectionState {
    return this.state;
  }

  public getIsRecovered(): boolean {
    return this.isRecovered;
  }

  public subscribe(listener: (state: ConnectionState) => void): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => this.listeners.delete(listener);
  }

  public setConnected(connected: boolean): void {
    if (connected) {
      if (this.reconnectingTimer) {
        clearTimeout(this.reconnectingTimer);
        this.reconnectingTimer = null;
      }

      if (this.state === 'reconnecting' || this.state === 'offline') {
        this.isRecovered = true;
        if (this.backOnlineTimer) clearTimeout(this.backOnlineTimer);
        this.backOnlineTimer = (typeof window !== 'undefined' ? window.setTimeout : setTimeout)(() => {
          this.isRecovered = false;
          this.notify();
        }, 2000) as unknown as number;
      }

      this.state = 'online';
      this.notify();
    } else {
      // Transition to reconnecting only after 3 seconds disconnected
      if (!this.reconnectingTimer && this.state === 'online') {
        this.reconnectingTimer = (typeof window !== 'undefined' ? window.setTimeout : setTimeout)(() => {
          this.state = 'reconnecting';
          this.notify();
        }, 3000) as unknown as number;
      } else if (this.state === 'connecting') {
        this.reconnectingTimer = (typeof window !== 'undefined' ? window.setTimeout : setTimeout)(() => {
          this.state = 'offline';
          this.notify();
        }, 6000) as unknown as number;
      }
    }
  }

  private notify(): void {
    this.listeners.forEach((l) => l(this.state));
  }
}

export function useConnectionState(isConnected: boolean) {
  const [machine] = useState(() => new ConnectionStateMachine(isConnected));
  const [state, setState] = useState<ConnectionState>(() => machine.getState());
  const [isRecovered, setIsRecovered] = useState(() => machine.getIsRecovered());

  useEffect(() => {
    machine.setConnected(isConnected);
  }, [isConnected, machine]);

  useEffect(() => {
    const unsub = machine.subscribe((s) => {
      setState(s);
      setIsRecovered(machine.getIsRecovered());
    });
    return unsub;
  }, [machine]);

  return { state, isRecovered };
}
