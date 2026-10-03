-- Migration 0011: Voice Presence Tracking & Opaque Identity Model
CREATE TABLE IF NOT EXISTS "voice_presence" (
  "user_id" uuid PRIMARY KEY REFERENCES "users"("id") ON DELETE cascade,
  "channel_slug" varchar(64) NOT NULL,
  "identity" varchar(64) NOT NULL,
  "is_muted" boolean DEFAULT true NOT NULL,
  "is_deafened" boolean DEFAULT false NOT NULL,
  "joined_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
  "last_seen_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE INDEX IF NOT EXISTS "voice_presence_channel_idx" ON "voice_presence" ("channel_slug");
CREATE INDEX IF NOT EXISTS "voice_presence_last_seen_idx" ON "voice_presence" ("last_seen_at");
