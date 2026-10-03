-- Migration 0002: Settings, Privacy, Handle History, Karma Ledger & User Stats

ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "handle_changed_at" timestamp with time zone;
ALTER TABLE "sessions" ADD COLUMN IF NOT EXISTS "user_agent_label" varchar(128);
ALTER TABLE "sessions" ADD COLUMN IF NOT EXISTS "last_used_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL;

CREATE TABLE IF NOT EXISTS "handle_history" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE cascade,
  "old_handle" varchar(32) NOT NULL,
  "new_handle" varchar(32) NOT NULL,
  "changed_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
  "reserved_until" timestamp with time zone NOT NULL
);
CREATE INDEX IF NOT EXISTS "handle_history_user_id_idx" ON "handle_history" ("user_id");
CREATE INDEX IF NOT EXISTS "handle_history_old_handle_idx" ON "handle_history" ("old_handle");
CREATE INDEX IF NOT EXISTS "handle_history_reserved_until_idx" ON "handle_history" ("reserved_until");

CREATE TABLE IF NOT EXISTS "privacy_settings" (
  "user_id" uuid PRIMARY KEY REFERENCES "users"("id") ON DELETE cascade,
  "profile_visibility" varchar(16) DEFAULT 'everyone' NOT NULL,
  "show_karma" boolean DEFAULT true NOT NULL,
  "show_stats" boolean DEFAULT true NOT NULL,
  "show_badges" boolean DEFAULT true NOT NULL,
  "show_active_rooms" boolean DEFAULT false NOT NULL,
  "show_online_status" boolean DEFAULT false NOT NULL,
  "allow_dm_requests" varchar(16) DEFAULT 'everyone' NOT NULL,
  "hide_notification_previews" boolean DEFAULT false NOT NULL,
  "updated_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);
CREATE INDEX IF NOT EXISTS "privacy_settings_user_id_idx" ON "privacy_settings" ("user_id");

CREATE TABLE IF NOT EXISTS "karma_events" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE cascade,
  "actor_id" uuid REFERENCES "users"("id") ON DELETE set null,
  "source_type" varchar(32) NOT NULL,
  "source_id" varchar(64) NOT NULL,
  "delta" integer NOT NULL,
  "reason" varchar(255) NOT NULL,
  "created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);
CREATE INDEX IF NOT EXISTS "karma_events_user_id_idx" ON "karma_events" ("user_id");
CREATE INDEX IF NOT EXISTS "karma_events_user_actor_created_idx" ON "karma_events" ("user_id", "actor_id", "created_at");
CREATE INDEX IF NOT EXISTS "karma_events_source_lookup_idx" ON "karma_events" ("source_type", "source_id");
CREATE INDEX IF NOT EXISTS "karma_events_created_at_idx" ON "karma_events" ("created_at");

CREATE TABLE IF NOT EXISTS "user_stats" (
  "user_id" uuid PRIMARY KEY REFERENCES "users"("id") ON DELETE cascade,
  "karma" integer DEFAULT 0 NOT NULL,
  "messages_sent" integer DEFAULT 0 NOT NULL,
  "comments_sent" integer DEFAULT 0 NOT NULL,
  "reactions_received" integer DEFAULT 0 NOT NULL,
  "reactions_given" integer DEFAULT 0 NOT NULL,
  "confession_reactions_received" integer DEFAULT 0 NOT NULL,
  "projects_started" integer DEFAULT 0 NOT NULL,
  "projects_joined" integer DEFAULT 0 NOT NULL,
  "days_active" integer DEFAULT 1 NOT NULL,
  "current_streak" integer DEFAULT 1 NOT NULL,
  "longest_streak" integer DEFAULT 1 NOT NULL,
  "updated_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);
CREATE INDEX IF NOT EXISTS "user_stats_karma_idx" ON "user_stats" ("karma");

CREATE TABLE IF NOT EXISTS "user_activity_days" (
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE cascade,
  "day" date NOT NULL,
  "created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
  PRIMARY KEY ("user_id", "day")
);
CREATE INDEX IF NOT EXISTS "user_activity_days_user_day_idx" ON "user_activity_days" ("user_id", "day");

CREATE TABLE IF NOT EXISTS "data_exports" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE cascade,
  "status" varchar(16) DEFAULT 'pending' NOT NULL,
  "data_payload" jsonb,
  "created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
  "expires_at" timestamp with time zone NOT NULL
);
CREATE INDEX IF NOT EXISTS "data_exports_user_id_idx" ON "data_exports" ("user_id");
CREATE INDEX IF NOT EXISTS "data_exports_created_at_idx" ON "data_exports" ("created_at");
