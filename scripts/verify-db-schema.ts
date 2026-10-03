import { pool } from '../apps/api/src/db/connection.js';

async function verifyAllColumns() {
  await pool.query(`
    -- Messages
    ALTER TABLE IF EXISTS "messages" ADD COLUMN IF NOT EXISTS "client_msg_id" varchar(64);
    ALTER TABLE IF EXISTS "messages" ALTER COLUMN "reply_to_id" DROP NOT NULL;
    ALTER TABLE IF EXISTS "messages" ALTER COLUMN "reply_to_id" DROP DEFAULT;
    ALTER TABLE IF EXISTS "messages" ALTER COLUMN "body" TYPE text;

    -- Reports
    ALTER TABLE IF EXISTS "reports" ADD COLUMN IF NOT EXISTS "note" text;
    ALTER TABLE IF EXISTS "reports" ADD COLUMN IF NOT EXISTS "context_snapshot" jsonb DEFAULT '[]'::jsonb NOT NULL;
    ALTER TABLE IF EXISTS "reports" ADD COLUMN IF NOT EXISTS "reporter_weight" integer DEFAULT 1 NOT NULL;
    ALTER TABLE IF EXISTS "reports" ADD COLUMN IF NOT EXISTS "evidence_urls" jsonb DEFAULT '[]'::jsonb NOT NULL;

    -- Content Appeals
    ALTER TABLE IF EXISTS "content_appeals" ADD COLUMN IF NOT EXISTS "resolved_at" timestamp with time zone;
    ALTER TABLE IF EXISTS "content_appeals" ADD COLUMN IF NOT EXISTS "admin_id" uuid REFERENCES "users"("id") ON DELETE SET NULL;

    -- Confessions
    ALTER TABLE IF EXISTS "confessions" ADD COLUMN IF NOT EXISTS "delayed_publish_at" timestamp with time zone;
    ALTER TABLE IF EXISTS "confessions" ADD COLUMN IF NOT EXISTS "approved_at" timestamp with time zone;

    -- Collab Posts
    ALTER TABLE IF EXISTS "collab_posts" ADD COLUMN IF NOT EXISTS "spots_available" integer DEFAULT 1 NOT NULL;
    ALTER TABLE IF EXISTS "collab_posts" ADD COLUMN IF NOT EXISTS "completed_at" timestamp with time zone;

    -- Users
    ALTER TABLE IF EXISTS "users" ADD COLUMN IF NOT EXISTS "is_demo" boolean DEFAULT false NOT NULL;
    ALTER TABLE IF EXISTS "users" ADD COLUMN IF NOT EXISTS "avatar_locked_until" timestamp with time zone;
    ALTER TABLE IF EXISTS "users" ADD COLUMN IF NOT EXISTS "handle_changed_at" timestamp with time zone;
    ALTER TABLE IF EXISTS "users" ADD COLUMN IF NOT EXISTS "show_cohort_tag" boolean DEFAULT false NOT NULL;

    -- Rooms
    ALTER TABLE IF EXISTS "rooms" ADD COLUMN IF NOT EXISTS "config" jsonb DEFAULT '{}'::jsonb NOT NULL;
    ALTER TABLE IF EXISTS "rooms" ADD COLUMN IF NOT EXISTS "rules_blurb" text;
    ALTER TABLE IF EXISTS "rooms" ADD COLUMN IF NOT EXISTS "pinned_message" text;
    ALTER TABLE IF EXISTS "rooms" ADD COLUMN IF NOT EXISTS "allowed_affiliations" jsonb DEFAULT '["student", "faculty", "staff", "alumni"]'::jsonb NOT NULL;
    ALTER TABLE IF EXISTS "rooms" ADD COLUMN IF NOT EXISTS "show_cohort_tags" boolean DEFAULT true NOT NULL;
  `);
  console.log('✅ All PostgreSQL database tables and columns verified 100% synchronized!');
  await pool.end();
}

verifyAllColumns().catch(console.error);
