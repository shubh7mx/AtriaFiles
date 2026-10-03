-- Migration 0012: Dual Email Hash Versioning for Key Rotation
ALTER TABLE IF EXISTS "users" ADD COLUMN IF NOT EXISTS "email_hash_version" smallint DEFAULT 1 NOT NULL;
ALTER TABLE IF EXISTS "otp_codes" ADD COLUMN IF NOT EXISTS "email_hash_version" smallint DEFAULT 1 NOT NULL;
