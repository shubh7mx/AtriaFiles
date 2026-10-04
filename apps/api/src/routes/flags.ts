import { Hono } from 'hono';
import { getLaunchFeatureFlags, updateLaunchFeatureFlag, type LaunchFeatureFlags } from '../db/feature-flags.js';
import { requireAuth, requireRole, type AppEnv } from '../middlewares/auth.js';

export const flagsRouter = new Hono<AppEnv>();

/**
 * GET /api/flags
 * Publicly exposes current launch feature flags (cached 30s)
 */
flagsRouter.get('/', async (c) => {
  const flags = await getLaunchFeatureFlags();
  return c.json({ ok: true, flags });
});

/**
 * POST /api/flags/:key
 * Allows administrators to toggle flags with immediate cache invalidation
 */
flagsRouter.post('/:key', requireAuth, requireRole(['admin']), async (c) => {
  const key = c.req.param('key') as keyof LaunchFeatureFlags;
  const body = await c.req.json().catch(() => ({}));
  const value = body.value !== undefined ? body.value : (body.enabled !== undefined ? Boolean(body.enabled) : true);

  await updateLaunchFeatureFlag(key, value);
  const updatedFlags = await getLaunchFeatureFlags();

  return c.json({ ok: true, flags: updatedFlags });
});
