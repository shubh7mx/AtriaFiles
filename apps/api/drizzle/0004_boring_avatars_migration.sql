-- Migration 0004: Drop legacy avatar_seed, update avatar_config to v:2

ALTER TABLE "users" DROP COLUMN IF EXISTS "avatar_seed";

-- Seed randomized v:2 boring-avatars config for all existing users with null config
UPDATE "users" 
SET "avatar_config" = jsonb_build_object(
  'v', 2,
  'variant', 'beam',
  'palette', 'underground',
  'seed', lower(substring(md5(random()::text) from 1 for 12))
)
WHERE "avatar_config" IS NULL OR ("avatar_config"->>'v')::int < 2;
