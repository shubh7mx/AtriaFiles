import { pool } from '../apps/api/src/db/connection.js';

async function fix() {
  await pool.query(`
    DO $$ BEGIN
      CREATE TYPE "public"."feedback_status" AS ENUM('open', 'seen', 'in_progress', 'resolved', 'wont_fix');
    EXCEPTION
      WHEN duplicate_object THEN null;
    END $$;

    ALTER TABLE "rooms" ADD COLUMN IF NOT EXISTS "rules_blurb" text;
    ALTER TABLE "rooms" ADD COLUMN IF NOT EXISTS "pinned_message" text;
    ALTER TABLE "rooms" ADD COLUMN IF NOT EXISTS "config" jsonb;

    CREATE TABLE IF NOT EXISTS "feedback_posts" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "author_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE cascade,
      "category" varchar(64) NOT NULL,
      "title" varchar(120) NOT NULL,
      "body" text NOT NULL,
      "status" "feedback_status" DEFAULT 'open' NOT NULL,
      "official_note" text,
      "upvote_count" integer DEFAULT 1 NOT NULL,
      "comment_count" integer DEFAULT 0 NOT NULL,
      "created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
      "updated_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
    );

    CREATE TABLE IF NOT EXISTS "feedback_votes" (
      "post_id" uuid NOT NULL REFERENCES "feedback_posts"("id") ON DELETE cascade,
      "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE cascade,
      "created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
      CONSTRAINT "feedback_votes_post_user_pk" PRIMARY KEY("post_id", "user_id")
    );

    CREATE TABLE IF NOT EXISTS "feedback_comments" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "post_id" uuid NOT NULL REFERENCES "feedback_posts"("id") ON DELETE cascade,
      "author_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE cascade,
      "body" text NOT NULL,
      "created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
    );
  `);
  console.log('✅ Feedback tables and types verified in database');
  await pool.end();
}

fix().catch(console.error);
