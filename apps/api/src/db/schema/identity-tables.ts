import {
  pgTable,
  uuid,
  varchar,
  text,
  integer,
  smallint,
  timestamp,
  boolean,
  jsonb,
  index,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { users } from './tables.js';

// ---------------------------------------------------------------------------
// 29. Branches
// ---------------------------------------------------------------------------
export const branches = pgTable(
  'branches',
  {
    code: text('code').primaryKey(),
    name: text('name').notNull(),
    active: boolean('active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
);

// ---------------------------------------------------------------------------
// 30. Faculty Allowlist (Stores only email hashes!)
// ---------------------------------------------------------------------------
export const facultyAllowlist = pgTable(
  'faculty_allowlist',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    emailHash: varchar('email_hash', { length: 64 }).notNull().unique(),
    note: text('note'),
    addedBy: uuid('added_by').references(() => users.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    index('faculty_allowlist_email_hash_idx').on(table.emailHash),
  ],
);

// ---------------------------------------------------------------------------
// 31. Invite Batches
// ---------------------------------------------------------------------------
export const inviteBatches = pgTable(
  'invite_batches',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    label: varchar('label', { length: 128 }).notNull(),
    codeHash: varchar('code_hash', { length: 64 }).notNull().unique(),
    cohortYear: smallint('cohort_year').notNull(),
    branchCode: text('branch_code'),
    maxUses: integer('max_uses').notNull().default(50),
    uses: integer('uses').notNull().default(0),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    restrictions: jsonb('restrictions').default({ noDms: true, noLinks: true, noCollabCreation: true }),
    isTrusted: boolean('is_trusted').notNull().default(false),
    createdBy: uuid('created_by').references(() => users.id, {
      onDelete: 'set null',
    }),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    index('invite_batches_code_hash_idx').on(table.codeHash),
  ],
);

// ---------------------------------------------------------------------------
// 32. Invite Redemptions
// ---------------------------------------------------------------------------
export const inviteRedemptions = pgTable(
  'invite_redemptions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    batchId: uuid('batch_id')
      .notNull()
      .references(() => inviteBatches.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    index('invite_redemptions_batch_user_idx').on(table.batchId, table.userId),
  ],
);

// ---------------------------------------------------------------------------
// 33. First-Year Student Verification Requests & Allowlist
// ---------------------------------------------------------------------------
export const firstYearVerifications = pgTable(
  'first_year_verifications',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    admissionNumberEncrypted: text('admission_number_encrypted').notNull(),
    emailHash: varchar('email_hash', { length: 64 }).notNull(),
    deliveryEmailEncrypted: text('delivery_email_encrypted').notNull(),
    branch: varchar('branch', { length: 64 }).notNull(),
    status: varchar('status', { length: 24 }).notNull().default('pending'), // 'pending' | 'approved' | 'rejected'
    adminNote: text('admin_note'),
    decidedBy: uuid('decided_by').references(() => users.id, { onDelete: 'set null' }),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    index('first_year_verifications_email_hash_idx').on(table.emailHash),
    index('first_year_verifications_status_idx').on(table.status),
  ],
);

export const firstYearAllowlist = pgTable(
  'first_year_allowlist',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    emailHash: varchar('email_hash', { length: 64 }).notNull().unique(),
    deliveryEmailEncrypted: text('delivery_email_encrypted').notNull(),
    branch: varchar('branch', { length: 64 }).notNull(),
    approvedBy: uuid('approved_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .default(sql`CURRENT_TIMESTAMP`),
  },
  (table) => [
    index('first_year_allowlist_email_hash_idx').on(table.emailHash),
  ],
);
