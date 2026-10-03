-- Migration 0003: Shareable Cards, Reports Evidence Snapshots, Strikes & Appeals

ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "avatar_locked_until" timestamp with time zone;
ALTER TABLE "confessions" ADD COLUMN IF NOT EXISTS "sequential_id" bigserial;
ALTER TABLE "confessions" ADD COLUMN IF NOT EXISTS "is_shareable" boolean DEFAULT true NOT NULL;
ALTER TABLE "confessions" ADD COLUMN IF NOT EXISTS "is_self_harm" boolean DEFAULT false NOT NULL;
CREATE INDEX IF NOT EXISTS "confessions_sequential_id_idx" ON "confessions" ("sequential_id");

ALTER TABLE "reports" ADD COLUMN IF NOT EXISTS "context_snapshot" jsonb DEFAULT '{}'::jsonb NOT NULL;
ALTER TABLE "reports" ADD COLUMN IF NOT EXISTS "reporter_weight" integer DEFAULT 100 NOT NULL;

CREATE TABLE IF NOT EXISTS "user_strikes" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE cascade,
  "action_by" uuid REFERENCES "users"("id") ON DELETE set null,
  "severity" varchar(32) NOT NULL,
  "reason" text NOT NULL,
  "report_id" uuid,
  "expires_at" timestamp with time zone NOT NULL,
  "created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);
CREATE INDEX IF NOT EXISTS "user_strikes_user_id_idx" ON "user_strikes" ("user_id");
CREATE INDEX IF NOT EXISTS "user_strikes_expires_at_idx" ON "user_strikes" ("expires_at");

CREATE TABLE IF NOT EXISTS "content_appeals" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE cascade,
  "report_id" uuid NOT NULL,
  "original_mod_id" uuid,
  "reason" text NOT NULL,
  "status" varchar(16) DEFAULT 'pending' NOT NULL,
  "decided_by" uuid REFERENCES "users"("id") ON DELETE set null,
  "decision_note" text,
  "created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
  "decided_at" timestamp with time zone
);
CREATE INDEX IF NOT EXISTS "content_appeals_user_id_idx" ON "content_appeals" ("user_id");
CREATE INDEX IF NOT EXISTS "content_appeals_status_idx" ON "content_appeals" ("status");
