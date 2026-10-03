-- Migration 0006: Room Config, Brutal Feedback & Rules Structure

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
CREATE INDEX IF NOT EXISTS "feedback_posts_category_idx" ON "feedback_posts" ("category");
CREATE INDEX IF NOT EXISTS "feedback_posts_status_idx" ON "feedback_posts" ("status");
CREATE INDEX IF NOT EXISTS "feedback_posts_created_at_idx" ON "feedback_posts" ("created_at");
CREATE INDEX IF NOT EXISTS "feedback_posts_upvotes_idx" ON "feedback_posts" ("upvote_count");

CREATE TABLE IF NOT EXISTS "feedback_votes" (
  "post_id" uuid NOT NULL REFERENCES "feedback_posts"("id") ON DELETE cascade,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE cascade,
  "created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
  CONSTRAINT "feedback_votes_post_user_pk" PRIMARY KEY("post_id", "user_id")
);
CREATE INDEX IF NOT EXISTS "feedback_votes_user_id_idx" ON "feedback_votes" ("user_id");

CREATE TABLE IF NOT EXISTS "feedback_comments" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "post_id" uuid NOT NULL REFERENCES "feedback_posts"("id") ON DELETE cascade,
  "author_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE cascade,
  "body" text NOT NULL,
  "created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);
CREATE INDEX IF NOT EXISTS "feedback_comments_post_id_idx" ON "feedback_comments" ("post_id");
CREATE INDEX IF NOT EXISTS "feedback_comments_author_id_idx" ON "feedback_comments" ("author_id");
