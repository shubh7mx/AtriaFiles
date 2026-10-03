import { pgTable, varchar, integer, timestamp, text, index } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';

export const media = pgTable(
  'media',
  {
    id: varchar('id', { length: 64 }).primaryKey(), // SHA-256 hash
    mime: varchar('mime', { length: 64 }).notNull(),
    width: integer('width').notNull(),
    height: integer('height').notNull(),
    bytes: integer('bytes').notNull(),
    blurhash: text('blurhash'),
    phash: varchar('phash', { length: 64 }),
    status: varchar('status', { length: 32 }).notNull().default('ok'), // ok, held, removed
    uploaderId: text('uploader_id'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    index('media_phash_idx').on(table.phash),
    index('media_status_idx').on(table.status),
    index('media_created_at_idx').on(table.createdAt),
  ],
);
