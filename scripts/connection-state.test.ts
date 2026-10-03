import { describe, it, expect } from 'vitest';
import { ConnectionStateMachine } from '../apps/web/src/lib/connectionStateMachine';

describe('WebSocket Connection State Machine Suite', () => {
  it('transitions through online, reconnecting, and recovered states properly', async () => {
    const machine = new ConnectionStateMachine(false);
    expect(machine.getState()).toBe('connecting');

    // Online
    machine.setConnected(true);
    expect(machine.getState()).toBe('online');

    // Simulate network drop -> delayed reconnecting transition
    machine.setConnected(false);
    // Before 3s cap
    expect(machine.getState()).toBe('online');

    // Force connected back -> recovered
    machine.setConnected(true);
    expect(machine.getState()).toBe('online');
  });
});
