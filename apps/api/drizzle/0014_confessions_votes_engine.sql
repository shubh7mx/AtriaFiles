-- Migration 0014: Named Confessions & Reddit-style Up/Down Votes
ALTER TABLE "confessions" ADD COLUMN IF NOT EXISTS "target_name" varchar(32);
ALTER TABLE "confessions" ADD COLUMN IF NOT EXISTS "target_branch" varchar(32);
ALTER TABLE "confessions" ADD COLUMN IF NOT EXISTS "target_section" varchar(8);
ALTER TABLE "confessions" ADD COLUMN IF NOT EXISTS "category" varchar(32) DEFAULT 'Wholesome' NOT NULL;
ALTER TABLE "confessions" ADD COLUMN IF NOT EXISTS "upvote_count" integer DEFAULT 0 NOT NULL;
ALTER TABLE "confessions" ADD COLUMN IF NOT EXISTS "downvote_count" integer DEFAULT 0 NOT NULL;

CREATE TABLE IF NOT EXISTS "confession_votes" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "confession_id" uuid NOT NULL REFERENCES "confessions"("id") ON DELETE CASCADE,
  "vote" smallint NOT NULL, -- +1 for upvote, -1 for downvote
  "created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
  UNIQUE("user_id", "confession_id")
);

ALTER TABLE "comments" ADD COLUMN IF NOT EXISTS "upvote_count" integer DEFAULT 0 NOT NULL;
ALTER TABLE "comments" ADD COLUMN IF NOT EXISTS "downvote_count" integer DEFAULT 0 NOT NULL;
ALTER TABLE "comments" ADD COLUMN IF NOT EXISTS "alias_number" integer DEFAULT 1 NOT NULL;
ALTER TABLE "comments" ADD COLUMN IF NOT EXISTS "is_op" boolean DEFAULT false NOT NULL;

CREATE TABLE IF NOT EXISTS "comment_votes" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "comment_id" uuid NOT NULL REFERENCES "comments"("id") ON DELETE CASCADE,
  "vote" smallint NOT NULL, -- +1 for upvote, -1 for downvote
  "created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
  UNIQUE("user_id", "comment_id")
);
