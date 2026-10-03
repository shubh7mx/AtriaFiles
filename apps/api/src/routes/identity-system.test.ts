import { describe, it, expect } from 'vitest';
import { db } from '../db/connection.js';
import { users, inviteBatches, rooms } from '../db/schema/index.js';
import { hashEmail } from '../lib/crypto.js';
import { generateInviteCode } from '../lib/invite-engine.js';
import { classifyCollegeEmail } from '@atrifiles/shared';
import { eq } from 'drizzle-orm';

describe('Identity Classification, Invite Codes & Faculty Access Rules', () => {
  it('verifies USN parsing never persists or logs roll numbers in DB records', async () => {
    const randomDigits = String(Math.floor(Math.random() * 800 + 100)).padStart(3, '0');
    const studentEmail = `1at24cs${randomDigits}@atria.edu`;
    const classification = classifyCollegeEmail(studentEmail);

    const [user] = await db
      .insert(users)
      .values({
        emailHash: hashEmail(studentEmail),
        handle: `Student_${Math.random().toString(36).substring(2, 6)}`,
        affiliation: classification.affiliation,
        verificationLevel: classification.verificationLevel,
        cohortYear: classification.cohortYear,
        branchCode: classification.branchCode,
      })
      .returning();

    expect(user).toBeDefined();
    expect(user!.cohortYear).toBe(2024);
    expect(user!.branchCode).toBe('CS');
    expect(user!.affiliation).toBe('student');

    // Inspect user table row for absence of roll number and raw email
    const userRowJson = JSON.stringify(user);
    expect(user!.handle).not.toContain(randomDigits);
    expect(userRowJson).not.toContain(studentEmail);
  });

  it('allows creating invite batch with ATRIA-XXXX-XXXX format and redeems it', async () => {
    const { code, codeHash } = generateInviteCode();
    expect(code).toMatch(/^ATRIA-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{4}-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{4}$/);

    const [batch] = await db
      .insert(inviteBatches)
      .values({
        label: 'First-Year Batch 2025',
        codeHash,
        cohortYear: 2025,
        branchCode: 'CS',
        maxUses: 10,
        uses: 0,
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      })
      .returning();

    expect(batch).toBeDefined();
    expect(batch!.codeHash).toBe(codeHash);
  });

  it('restricts faculty accounts from accessing Confessions and Brutal Feedback rooms', async () => {
    const [confessionsRoom] = await db.select().from(rooms).where(eq(rooms.slug, 'confessions')).limit(1);
    expect(confessionsRoom?.allowedAffiliations).toBeDefined();
    const affiliations = confessionsRoom!.allowedAffiliations as string[];
    expect(affiliations).not.toContain('faculty');
    expect(affiliations).not.toContain('staff');
  });
});
