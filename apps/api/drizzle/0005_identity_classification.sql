-- Migration 0005: Identity Classification, Invite Batches, Branches, Faculty Allowlist, Room Affiliations

-- Create new Enums
DO $$ BEGIN
  CREATE TYPE "user_affiliation" AS ENUM ('student', 'faculty', 'staff', 'alumni', 'pending');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE "verification_level" AS ENUM ('college_email', 'invite_code', 'admin_approved');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- 1. Alter Users Table
ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "affiliation" "user_affiliation" NOT NULL DEFAULT 'student',
  ADD COLUMN IF NOT EXISTS "verification_level" "verification_level" NOT NULL DEFAULT 'college_email',
  ADD COLUMN IF NOT EXISTS "cohort_year" smallint,
  ADD COLUMN IF NOT EXISTS "branch_code" text,
  ADD COLUMN IF NOT EXISTS "show_cohort_tag" boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "is_demo" boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "avatar_locked_until" timestamp with time zone,
  ADD COLUMN IF NOT EXISTS "handle_changed_at" timestamp with time zone;

-- 2. Create Branches Table
CREATE TABLE IF NOT EXISTS "branches" (
  "code" text PRIMARY KEY,
  "name" text NOT NULL,
  "active" boolean NOT NULL DEFAULT true,
  "created_at" timestamp with time zone NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Seed initial branches
INSERT INTO "branches" ("code", "name", "active") VALUES
  ('CS', 'Computer Science and Engineering', true),
  ('IS', 'Information Science and Engineering', true),
  ('CD', 'Computer Science and Design', true),
  ('CG', 'Computer Science (AI & Machine Learning)', true),
  ('EC', 'Electronics and Communication Engineering', true),
  ('ME', 'Mechanical Engineering', true)
ON CONFLICT ("code") DO NOTHING;

-- 3. Create Faculty Allowlist Table (Stores only email hashes!)
CREATE TABLE IF NOT EXISTS "faculty_allowlist" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "email_hash" varchar(64) NOT NULL UNIQUE,
  "note" text,
  "added_by" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "created_at" timestamp with time zone NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS "faculty_allowlist_email_hash_idx" ON "faculty_allowlist"("email_hash");

-- 4. Create Invite Batches Table
CREATE TABLE IF NOT EXISTS "invite_batches" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "label" varchar(128) NOT NULL,
  "code_hash" varchar(64) NOT NULL UNIQUE,
  "cohort_year" smallint NOT NULL,
  "branch_code" text,
  "max_uses" integer NOT NULL DEFAULT 50,
  "uses" integer NOT NULL DEFAULT 0,
  "expires_at" timestamp with time zone NOT NULL,
  "restrictions" jsonb DEFAULT '{"noDms": true, "noLinks": true, "noCollabCreation": true}'::jsonb,
  "is_trusted" boolean NOT NULL DEFAULT false,
  "created_by" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "revoked_at" timestamp with time zone,
  "created_at" timestamp with time zone NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS "invite_batches_code_hash_idx" ON "invite_batches"("code_hash");

-- 5. Create Invite Redemptions Table
CREATE TABLE IF NOT EXISTS "invite_redemptions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "batch_id" uuid NOT NULL REFERENCES "invite_batches"("id") ON DELETE CASCADE,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "created_at" timestamp with time zone NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS "invite_redemptions_batch_user_idx" ON "invite_redemptions"("batch_id", "user_id");

-- 6. Alter Rooms Table: allowed_affiliations and show_cohort_tags
ALTER TABLE "rooms"
  ADD COLUMN IF NOT EXISTS "allowed_affiliations" jsonb NOT NULL DEFAULT '["student", "alumni", "mod", "admin"]'::jsonb,
  ADD COLUMN IF NOT EXISTS "show_cohort_tags" boolean NOT NULL DEFAULT true;

-- Update Confessions & Brutal Feedback to forbid cohort tags and block faculty
UPDATE "rooms"
SET "show_cohort_tags" = false,
    "allowed_affiliations" = '["student", "alumni", "mod", "admin"]'::jsonb
WHERE "slug" IN ('confessions', 'brutal');

-- Open General & Collab explicitly to faculty
UPDATE "rooms"
SET "allowed_affiliations" = '["student", "faculty", "staff", "alumni", "mod", "admin"]'::jsonb
WHERE "slug" IN ('general', 'collab');
