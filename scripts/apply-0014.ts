import { pool } from '../apps/api/src/db/connection.js';
import fs from 'node:fs';
import path from 'node:path';

async function applyMigration0014() {
  const sqlContent = fs.readFileSync(path.resolve(process.cwd(), 'apps/api/drizzle/0014_confessions_votes_engine.sql'), 'utf-8');
  await pool.query(sqlContent);
  console.log('✅ Applied Migration 0014 locally.');
  await pool.end();
}

applyMigration0014().catch(console.error);
