-- Migration 0013: Separate Collab Identity & Request Engine
CREATE TABLE IF NOT EXISTS "collab_profiles" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "user_id" uuid NOT NULL UNIQUE REFERENCES "users"("id") ON DELETE CASCADE,
  "display_name" varchar(24) NOT NULL,
  "semester" smallint NOT NULL DEFAULT 1,
  "branch" varchar(32) NOT NULL DEFAULT 'Computer Science',
  "skills" text[] NOT NULL DEFAULT '{}'::text[],
  "avatar_seed" integer NOT NULL DEFAULT 42,
  "created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
  "name_changed_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE IF NOT EXISTS "collab_requests" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "collab_id" uuid NOT NULL REFERENCES "collab_posts"("id") ON DELETE CASCADE,
  "requester_profile_id" uuid NOT NULL REFERENCES "collab_profiles"("id") ON DELETE CASCADE,
  "status" varchar(16) NOT NULL DEFAULT 'pending',
  "note" varchar(200),
  "decided_at" timestamp with time zone,
  "expires_at" timestamp with time zone DEFAULT (CURRENT_TIMESTAMP + interval '14 days') NOT NULL,
  "created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE IF NOT EXISTS "collab_blocks" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "blocker_profile_id" uuid NOT NULL REFERENCES "collab_profiles"("id") ON DELETE CASCADE,
  "blocked_profile_id" uuid NOT NULL REFERENCES "collab_profiles"("id") ON DELETE CASCADE,
  "created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
  UNIQUE("blocker_profile_id", "blocked_profile_id")
);

ALTER TABLE "collab_posts" ADD COLUMN IF NOT EXISTS "creator_profile_id" uuid REFERENCES "collab_profiles"("id") ON DELETE CASCADE;
ALTER TABLE "collab_posts" ADD COLUMN IF NOT EXISTS "category" varchar(32) DEFAULT 'Side project' NOT NULL;
ALTER TABLE "collab_posts" ADD COLUMN IF NOT EXISTS "semester" smallint DEFAULT 1 NOT NULL;
ALTER TABLE "collab_posts" ADD COLUMN IF NOT EXISTS "branch" varchar(32) DEFAULT 'Computer Science' NOT NULL;
ALTER TABLE "collab_posts" ADD COLUMN IF NOT EXISTS "meeting_mode" varchar(16) DEFAULT 'Online' NOT NULL;
ALTER TABLE "collab_posts" ADD COLUMN IF NOT EXISTS "deadline" timestamp with time zone DEFAULT (CURRENT_TIMESTAMP + interval '30 days') NOT NULL;
ALTER TABLE "collab_members" ADD COLUMN IF NOT EXISTS "profile_id" uuid REFERENCES "collab_profiles"("id") ON DELETE CASCADE;
