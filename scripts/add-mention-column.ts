import { pool } from '../apps/api/src/db/connection.js';

async function update() {
  await pool.query(`
    ALTER TABLE "privacy_settings" ADD COLUMN IF NOT EXISTS "who_can_mention_me" varchar(24) DEFAULT 'everyone' NOT NULL;
  `);
  console.log('✅ privacy_settings.who_can_mention_me column added');
  await pool.end();
}

update().catch(console.error);
