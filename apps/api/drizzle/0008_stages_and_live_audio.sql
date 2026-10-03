-- Migration 0008: Audio Stages & Interactive Controls

DO $$ BEGIN
  CREATE TYPE "public"."stage_status" AS ENUM('draft', 'pending_review', 'changes_requested', 'approved', 'live', 'ended', 'cancelled', 'rejected', 'expired');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE "public"."stage_mod_status" AS ENUM('invited', 'accepted', 'declined');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE "public"."stage_question_status" AS ENUM('open', 'pinned', 'answered', 'hidden');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

CREATE TABLE IF NOT EXISTS "stages" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "host_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE cascade,
  "title" varchar(80) NOT NULL,
  "description" text DEFAULT '' NOT NULL,
  "category" varchar(64) NOT NULL,
  "starts_at" timestamp with time zone NOT NULL,
  "duration_minutes" integer DEFAULT 60 NOT NULL,
  "expected_size" integer DEFAULT 20 NOT NULL,
  "max_speakers" integer DEFAULT 8 NOT NULL,
  "allow_questions" boolean DEFAULT true NOT NULL,
  "faculty_allowed" boolean DEFAULT true NOT NULL,
  "status" "stage_status" DEFAULT 'pending_review' NOT NULL,
  "admin_note" text,
  "reviewed_by" uuid REFERENCES "users"("id") ON DELETE set null,
  "reviewed_at" timestamp with time zone,
  "started_at" timestamp with time zone,
  "ended_at" timestamp with time zone,
  "peak_listeners" integer DEFAULT 0 NOT NULL,
  "speaker_count" integer DEFAULT 1 NOT NULL,
  "linked_room_id" uuid REFERENCES "rooms"("id") ON DELETE set null,
  "created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
  "updated_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);
CREATE INDEX IF NOT EXISTS "stages_status_starts_at_idx" ON "stages" ("status", "starts_at");
CREATE INDEX IF NOT EXISTS "stages_host_id_idx" ON "stages" ("host_id");
CREATE INDEX IF NOT EXISTS "stages_category_idx" ON "stages" ("category");

CREATE TABLE IF NOT EXISTS "stage_moderators" (
  "stage_id" uuid NOT NULL REFERENCES "stages"("id") ON DELETE cascade,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE cascade,
  "status" "stage_mod_status" DEFAULT 'invited' NOT NULL,
  "invited_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
  "responded_at" timestamp with time zone,
  CONSTRAINT "stage_moderators_stage_id_user_id_pk" PRIMARY KEY("stage_id", "user_id")
);
CREATE INDEX IF NOT EXISTS "stage_moderators_user_id_idx" ON "stage_moderators" ("user_id");

CREATE TABLE IF NOT EXISTS "stage_reminders" (
  "stage_id" uuid NOT NULL REFERENCES "stages"("id") ON DELETE cascade,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE cascade,
  "created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
  CONSTRAINT "stage_reminders_stage_id_user_id_pk" PRIMARY KEY("stage_id", "user_id")
);
CREATE INDEX IF NOT EXISTS "stage_reminders_user_id_idx" ON "stage_reminders" ("user_id");

CREATE TABLE IF NOT EXISTS "stage_questions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "stage_id" uuid NOT NULL REFERENCES "stages"("id") ON DELETE cascade,
  "author_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE cascade,
  "body" varchar(200) NOT NULL,
  "upvotes" integer DEFAULT 1 NOT NULL,
  "pinned" boolean DEFAULT false NOT NULL,
  "status" "stage_question_status" DEFAULT 'open' NOT NULL,
  "show_handle" boolean DEFAULT false NOT NULL,
  "created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);
CREATE INDEX IF NOT EXISTS "stage_questions_stage_status_idx" ON "stage_questions" ("stage_id", "status");
CREATE INDEX IF NOT EXISTS "stage_questions_upvotes_idx" ON "stage_questions" ("upvotes");

CREATE TABLE IF NOT EXISTS "stage_bans" (
  "stage_id" uuid NOT NULL REFERENCES "stages"("id") ON DELETE cascade,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE cascade,
  "reason" text DEFAULT 'Removed from stage' NOT NULL,
  "banned_by" uuid REFERENCES "users"("id") ON DELETE set null,
  "created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
  CONSTRAINT "stage_bans_stage_id_user_id_pk" PRIMARY KEY("stage_id", "user_id")
);
CREATE INDEX IF NOT EXISTS "stage_bans_user_id_idx" ON "stage_bans" ("user_id");
