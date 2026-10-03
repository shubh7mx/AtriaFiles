-- Migration 0007: Voice Channels, Bans, and Reports
CREATE TABLE IF NOT EXISTS "voice_channels" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "slug" varchar(64) NOT NULL UNIQUE,
  "name" varchar(80) NOT NULL,
  "description" text DEFAULT '' NOT NULL,
  "is_default" boolean DEFAULT false NOT NULL,
  "is_locked" boolean DEFAULT false NOT NULL,
  "max_participants" integer DEFAULT 25 NOT NULL,
  "allowed_affiliations" jsonb DEFAULT '["student", "faculty", "staff", "alumni"]'::jsonb NOT NULL,
  "linked_room_id" uuid REFERENCES "rooms"("id") ON DELETE set null,
  "created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
  "updated_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);
CREATE INDEX IF NOT EXISTS "voice_channels_default_idx" ON "voice_channels" ("is_default");

CREATE TABLE IF NOT EXISTS "voice_bans" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE cascade,
  "channel_slug" varchar(64) NOT NULL,
  "until" timestamp with time zone,
  "reason" text DEFAULT 'Voice moderation action' NOT NULL,
  "actor_id" uuid REFERENCES "users"("id") ON DELETE set null,
  "created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);
CREATE INDEX IF NOT EXISTS "voice_bans_user_channel_idx" ON "voice_bans" ("user_id", "channel_slug");
CREATE INDEX IF NOT EXISTS "voice_bans_until_idx" ON "voice_bans" ("until");

CREATE TABLE IF NOT EXISTS "voice_reports" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "reporter_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE cascade,
  "channel_slug" varchar(64) NOT NULL,
  "reason" text NOT NULL,
  "details" text,
  "participant_snapshot" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "status" varchar(32) DEFAULT 'open' NOT NULL,
  "created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);
CREATE INDEX IF NOT EXISTS "voice_reports_channel_idx" ON "voice_reports" ("channel_slug");
CREATE INDEX IF NOT EXISTS "voice_reports_status_idx" ON "voice_reports" ("status");
