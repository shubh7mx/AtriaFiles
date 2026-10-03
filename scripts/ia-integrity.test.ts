import { describe, it, expect } from 'vitest';
import { createApp } from '../apps/api/src/app';
import { db } from '../apps/api/src/db/connection';
import { rooms } from '../apps/api/src/db/schema';
import { eq } from 'drizzle-orm';

describe('Information Architecture & Leaked ID Verification Suite', () => {
  it('GET /api/rooms returns strictly chat and feedback boards, excluding private dm or cards types', async () => {
    const app = createApp();
    const res = await app.request('/api/rooms');
    expect(res.status).toBe(200);

    const json = (await res.json()) as any;

    const allRoomItems = [
      ...(json.social || []),
      ...(json.campus || []),
      ...(json.requested || []),
      ...(json.private || []),
    ];

    expect(allRoomItems.length).toBeGreaterThanOrEqual(2);

    for (const r of allRoomItems) {
      // Must not leak internal IDs or DM slugs
      expect(r.slug).not.toMatch(/^dm_[0-9a-f]+/i);
      expect(r.name).not.toMatch(/^#?[0-9a-f]{12,}$/i);
      expect(r.name).not.toContain('#');
      expect(['chat', 'feedback']).toContain(r.type);
    }
  });

  it('verifies that canonical room descriptions match the launch contract', async () => {
    const [general] = await db.select().from(rooms).where(eq(rooms.slug, 'general')).limit(1);
    const [brutal] = await db.select().from(rooms).where(eq(rooms.slug, 'brutal')).limit(1);
    const [confessions] = await db.select().from(rooms).where(eq(rooms.slug, 'confessions')).limit(1);
    const [collab] = await db.select().from(rooms).where(eq(rooms.slug, 'collab')).limit(1);

    expect(general?.description).toBe('Casual chat about campus life, classes and everything else.');
    expect(brutal?.description).toBe('Honest feedback about courses, facilities and processes. Not about people.');
    expect(confessions?.description).toBe('Anonymous confessions, reviewed by moderators before they appear.');
    expect(collab?.description).toBe('Find teammates for hackathons, study groups and side projects.');
  });
});
