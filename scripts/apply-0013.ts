import { pool } from '../apps/api/src/db/connection.js';
import fs from 'node:fs';
import path from 'node:path';

async function applyMigration0013() {
  const sqlContent = fs.readFileSync(path.resolve(process.cwd(), 'apps/api/drizzle/0013_collab_identity_engine.sql'), 'utf-8');
  await pool.query(sqlContent);
  console.log('✅ Applied Migration 0013 locally.');
  await pool.end();
}

applyMigration0013().catch(console.error);
