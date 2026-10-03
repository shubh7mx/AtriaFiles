import { pool } from '../apps/api/src/db/connection.js';

async function fix() {
  await pool.query(`
    ALTER TABLE "messages" ALTER COLUMN "reply_to_id" DROP NOT NULL;
    ALTER TABLE "messages" ALTER COLUMN "reply_to_id" DROP DEFAULT;
  `);
  console.log('✅ messages.reply_to_id fixed to nullable with no default');
  await pool.end();
}

fix().catch(console.error);
