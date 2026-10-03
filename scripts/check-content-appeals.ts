import { pool } from '../apps/api/src/db/connection.js';

async function checkCols() {
  const res = await pool.query(`
    SELECT column_name, data_type 
    FROM information_schema.columns 
    WHERE table_name = 'content_appeals';
  `);
  console.log('content_appeals columns:', res.rows.map(r => r.column_name));

  // If resolved_at is missing, add it
  await pool.query(`
    ALTER TABLE "content_appeals" ADD COLUMN IF NOT EXISTS "resolved_at" timestamp with time zone;
  `);
  console.log('✅ content_appeals.resolved_at ensured');
  await pool.end();
}

checkCols().catch(console.error);
