import { pool } from '../apps/api/src/db/connection.js';

async function setupMigration() {
  await pool.query(`
    ALTER TABLE IF EXISTS "users" ADD COLUMN IF NOT EXISTS "email_hash_version" smallint DEFAULT 1 NOT NULL;
    ALTER TABLE IF EXISTS "otp_codes" ADD COLUMN IF NOT EXISTS "email_hash_version" smallint DEFAULT 1 NOT NULL;
  `);
  console.log('✅ Migration 0012 applied to database.');
  await pool.end();
}

setupMigration().catch(console.error);
