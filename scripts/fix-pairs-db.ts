import { pool } from '../apps/api/src/db/connection.js';

async function fix() {
  await pool.query(`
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

    CREATE TABLE IF NOT EXISTS "pairs" (
      "user_low" uuid NOT NULL REFERENCES "users"("id") ON DELETE cascade,
      "user_high" uuid NOT NULL REFERENCES "users"("id") ON DELETE cascade,
      "thread_id" uuid NOT NULL REFERENCES "rooms"("id") ON DELETE cascade,
      "status" "pair_status" DEFAULT 'active' NOT NULL,
      "created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
      CONSTRAINT "pairs_user_low_user_high_pk" PRIMARY KEY("user_low", "user_high")
    );
  `);
  console.log('✅ pair_requests and pairs tables verified');
  await pool.end();
}

fix().catch(console.error);
