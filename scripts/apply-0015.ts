import { pool } from '../apps/api/src/db/connection.js';
import fs from 'fs';
import path from 'path';

async function main() {
  const sql = fs.readFileSync(path.resolve('./apps/api/drizzle/0015_test_hygiene_and_threaded_comments.sql'), 'utf-8');
  await pool.query(sql);
  console.log('✅ Local migration 0015 applied successfully.');
  await pool.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
