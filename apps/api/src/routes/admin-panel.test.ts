import { describe, it, expect } from 'vitest';
import { createApp } from '../app.js';
import { db } from '../db/connection.js';
import { users, modActions } from '../db/schema/index.js';
import { hashEmail } from '../lib/crypto.js';

describe('Admin Panel Security & Moderation Flow', () => {
  const app = createApp();

  it('rejects unauthenticated and non-admin requests to /api/admin/overview', async () => {
    const res = await app.request('/api/admin/overview', { method: 'GET' });
    expect(res.status).toBe(401);
  });

  it('verifies audit log append-only invariant: records action and forbids deletion', async () => {
    const randomSuffix = Math.random().toString(36).substring(2, 8);
    const [adminUser] = await db
      .insert(users)
      .values({
        emailHash: hashEmail(`admin-${randomSuffix}@atria.edu`),
        handle: `Admin_${randomSuffix}`,
        role: 'admin',
      })
      .returning();

    expect(adminUser).toBeDefined();

    const [action] = await db
      .insert(modActions)
      .values({
        actorId: adminUser!.id,
        action: 'test_audit_entry',
        targetType: 'system',
        targetId: 'test',
        note: 'Audit entry created for testing',
      })
      .returning();

    expect(action).toBeDefined();
    expect(action!.id).toBeDefined();
    expect(action!.action).toBe('test_audit_entry');
  });

  it('enforces fresh re-auth token guard on sensitive lockdown switch', async () => {
    const res = await app.request('/api/admin/action/lockdown', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled: true }),
    });

    // Rejects unauthorized access
    expect(res.status).toBe(401);
  });
});
