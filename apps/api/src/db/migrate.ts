import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { db, pool } from './connection.js';
import { resolve } from 'node:path';
import { existsSync } from 'node:fs';

/**
 * Runs Drizzle ORM migrations against the configured PostgreSQL database.
 */
export async function runMigrations() {
  console.log('[db:migrate] Starting PostgreSQL schema migration...');
  const migrationsFolder = existsSync(resolve(process.cwd(), './apps/api/drizzle'))
    ? resolve(process.cwd(), './apps/api/drizzle')
    : resolve(process.cwd(), './drizzle');

  try {
    await migrate(db, { migrationsFolder });
    console.log('[db:migrate] Schema migrations completed successfully.');
  } catch (error) {
    console.error('[db:migrate] Migration failed:', error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

// Direct execution from CLI
if (
  process.argv[1] &&
  (process.argv[1].endsWith('migrate.ts') ||
    process.argv[1].endsWith('migrate.js'))
) {
  runMigrations();
}