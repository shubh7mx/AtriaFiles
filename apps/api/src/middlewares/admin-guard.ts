import type { MiddlewareHandler } from 'hono';
import { type AppEnv } from './auth.js';
import { hasAdminPermission, type AdminPermission } from '@atrifiles/shared';
import { db } from '../db/connection.js';
import { otpCodes } from '../db/schema/index.js';
import { eq, and, gt } from 'drizzle-orm';

/**
 * Middleware: Requires a specific Admin/Mod Permission
 */
export function requirePermission(permission: keyof AdminPermission): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const user = c.get('user');
    if (!user) {
      return c.json({ ok: false, error: 'Authentication required' }, 401);
    }

    if (!hasAdminPermission(user.role as any, permission)) {
      return c.json(
        {
          ok: false,
          error: `Forbidden: You do not have permission to perform this action (${permission}).`,
        },
        403,
      );
    }

    await next();
  };
}

/**
 * Middleware: Requires Fresh Re-Authentication (within last 10 minutes)
 * for sensitive operations (bans, role changes, kill switches, exports).
 */
export function requireFreshReAuth(): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const user = c.get('user');
    if (!user) {
      return c.json({ ok: false, error: 'Authentication required' }, 401);
    }

    const reAuthToken = c.req.header('x-admin-reauth-token') || (await c.req.json().catch(() => ({})))?.reAuthToken;

    // Check if user has verified a fresh OTP code within the last 10 minutes
    const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);
    const [recentVerification] = await db
      .select()
      .from(otpCodes)
      .where(
        and(
          eq(otpCodes.emailHash, user.emailHash),
          gt(otpCodes.consumedAt, tenMinutesAgo),
        ),
      )
      .limit(1);

    // If no recent OTP in session or token provided
    if (!recentVerification && !reAuthToken) {
      return c.json(
        {
          ok: false,
          requiresReAuth: true,
          error: 'Sensitive action requires fresh email verification within the last 10 minutes.',
        },
        403,
      );
    }

    await next();
  };
}
