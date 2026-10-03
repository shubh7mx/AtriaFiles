import { db, pool } from './connection.js';
import { users, modActions } from './schema/index.js';
import { hashEmail, generateRandomHandle } from '../lib/crypto.js';
import { generateDefaultAvatarConfig } from '../lib/avatar-engine.js';
import { eq } from 'drizzle-orm';

/**
 * CLI Tool: Promote a user to ADMIN (or create them as Admin) by College Email.
 *
 * Persistence Guarantee:
 * Role is permanently stored on the user's database record keyed by their immutable
 * salted HMAC email digest (`email_hash`).
 * Changing, rerolling, or resetting the pseudonym handle NEVER revokes Admin role.
 *
 * Usage:
 *   npm run admin:promote -- your-email@atria.edu
 *   npm run admin:create -- your-email@atria.edu
 */
export async function promoteAdmin() {
  const emailArg = process.argv[2];

  if (!emailArg || !emailArg.includes('@')) {
    console.error(
      '\n❌ Usage error: Please provide your college email as an argument:\n   npm run admin:promote -- 1at24cs048@atria.edu\n',
    );
    process.exit(1);
  }

  const rawEmail = emailArg.trim().toLowerCase();
  const emailHash = hashEmail(rawEmail);

  console.log(`\n======================================================`);
  console.log(`🔑 AtriaFiles Admin Provisioning Engine`);
  console.log(`======================================================`);
  console.log(`[admin] Target Email: ${rawEmail}`);
  console.log(`[admin] Derived HMAC Digest: ${emailHash.substring(0, 12)}... (Raw email is NEVER saved)`);

  try {
    const existing = await db
      .select()
      .from(users)
      .where(eq(users.emailHash, emailHash))
      .limit(1);

    if (existing.length > 0 && existing[0]) {
      const user = existing[0];
      const [updated] = await db
        .update(users)
        .set({
          role: 'admin',
          rulesAcceptedAt: user.rulesAcceptedAt || new Date(),
          status: 'active',
          updatedAt: new Date(),
        })
        .where(eq(users.id, user.id))
        .returning();

      // Record in immutable audit log
      await db.insert(modActions).values({
        actorId: user.id,
        action: 'promote_to_admin',
        targetType: 'user',
        targetId: user.id,
        note: `User @${user.handle} granted persistent ADMIN role via CLI tool`,
      });

      console.log(`\n✅ SUCCESS: Promoted existing account to persistent ADMIN!`);
      console.log(`   Handle      : @${updated!.handle}`);
      console.log(`   Role        : ADMIN`);
      console.log(`   Persistence : Keyed to Email HMAC hash (Survives handle rerolls & changes)`);
      console.log(`   Admin Route : http://localhost:5173/admin\n`);
    } else {
      const { handle } = generateRandomHandle();
      const avatarConfig = generateDefaultAvatarConfig();

      const [created] = await db
        .insert(users)
        .values({
          emailHash,
          handle: `Admin_${handle.slice(0, 8)}`,
          avatarConfig,
          role: 'admin',
          rulesAcceptedAt: new Date(),
          status: 'active',
        })
        .returning();

      // Record in audit log
      await db.insert(modActions).values({
        actorId: created!.id,
        action: 'create_admin_account',
        targetType: 'user',
        targetId: created!.id,
        note: `Created fresh persistent ADMIN account @${created!.handle} via CLI tool`,
      });

      console.log(`\n✅ SUCCESS: Created fresh persistent ADMIN account!`);
      console.log(`   Initial Handle : @${created!.handle}`);
      console.log(`   Role           : ADMIN`);
      console.log(`   Persistence    : Keyed to Email HMAC hash (Survives handle rerolls & changes)`);
      console.log(`   Next Step      : Login with ${rawEmail} at http://localhost:5173/login`);
      console.log(`   Admin Route    : http://localhost:5173/admin\n`);
    }
  } catch (err) {
    console.error('❌ Failed to promote/create admin user:', err);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

if (process.argv[1]?.endsWith('seed-admin.ts') || process.argv[1]?.endsWith('seed-admin.js')) {
  promoteAdmin().then(() => process.exit(0));
}
