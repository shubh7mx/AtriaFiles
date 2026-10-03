-- Migration 0009: Pair Up Architecture & Data Migration from dm_requests

DO $$ BEGIN
  CREATE TYPE "public"."pair_request_status" AS ENUM('pending', 'accepted', 'declined', 'cancelled', 'expired');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE "public"."pair_status" AS ENUM('active', 'unpaired');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

CREATE TABLE IF NOT EXISTS "pair_requests" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "from_user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE cascade,
  "to_user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE cascade,
  "status" "pair_request_status" DEFAULT 'pending' NOT NULL,
  "source_room_id" uuid REFERENCES "rooms"("id") ON DELETE set null,
  "source_message_id" bigint,
  "created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
  "decided_at" timestamp with time zone,
  "expires_at" timestamp with time zone DEFAULT (CURRENT_TIMESTAMP + INTERVAL '30 days') NOT NULL
);
CREATE INDEX IF NOT EXISTS "pair_requests_from_to_idx" ON "pair_requests" ("from_user_id", "to_user_id");
CREATE INDEX IF NOT EXISTS "pair_requests_to_status_idx" ON "pair_requests" ("to_user_id", "status");
CREATE INDEX IF NOT EXISTS "pair_requests_expires_at_idx" ON "pair_requests" ("expires_at");

CREATE TABLE IF NOT EXISTS "pairs" (
  "user_low" uuid NOT NULL REFERENCES "users"("id") ON DELETE cascade,
  "user_high" uuid NOT NULL REFERENCES "users"("id") ON DELETE cascade,
  "thread_id" uuid NOT NULL REFERENCES "rooms"("id") ON DELETE cascade,
  "status" "pair_status" DEFAULT 'active' NOT NULL,
  "created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
  CONSTRAINT "pairs_user_low_user_high_pk" PRIMARY KEY("user_low", "user_high")
);
CREATE INDEX IF NOT EXISTS "pairs_user_low_idx" ON "pairs" ("user_low");
CREATE INDEX IF NOT EXISTS "pairs_user_high_idx" ON "pairs" ("user_high");
CREATE INDEX IF NOT EXISTS "pairs_thread_id_idx" ON "pairs" ("thread_id");

-- Migrate existing accepted dm_requests into pairs (if dm_requests exists)
DO $$ BEGIN
  IF EXISTS (SELECT FROM information_schema.tables WHERE table_name = 'dm_requests') THEN
    INSERT INTO "pairs" ("user_low", "user_high", "thread_id", "status", "created_at")
    SELECT
      LEAST(from_user_id, to_user_id) AS user_low,
      GREATEST(from_user_id, to_user_id) AS user_high,
      room_id AS thread_id,
      'active'::pair_status,
      created_at
    FROM "dm_requests"
    WHERE status = 'accepted' AND room_id IS NOT NULL
    ON CONFLICT ("user_low", "user_high") DO NOTHING;
  END IF;
END $$;
