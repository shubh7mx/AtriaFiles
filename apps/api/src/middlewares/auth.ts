import type { MiddlewareHandler } from 'hono';
import { getCookie } from 'hono/cookie';
import { env } from '../config.js';
import { db } from '../db/connection.js';
import { sessions, users } from '../db/schema/index.js';
import { hashSecret } from '../lib/crypto.js';
import { eq, and, gt } from 'drizzle-orm';

export interface AppEnv {
  Variables: {
    user?: typeof users.$inferSelect;
    session?: typeof sessions.$inferSelect;
  };
}

export const SESSION_COOKIE_NAME = 'af_session';

/**
 * CSRF Protection Middleware:
 * Verifies that the Origin header matches WEB_ORIGIN on all state-mutating (non-GET/HEAD/OPTIONS) requests.
 */
export const csrfProtection: MiddlewareHandler<AppEnv> = async (c, next) => {
  const method = c.req.method.toUpperCase();
  if (['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    return next();
  }

  const origin = c.req.header('origin');
  if (origin) {
    const cleanOrigin = origin.replace(/\/+$/, '');
    if (!env.ALLOWED_ORIGINS.includes(cleanOrigin) && cleanOrigin !== env.WEB_ORIGIN) {
      return c.json({ ok: false, error: 'CSRF Origin validation failed' }, 403);
    }
  }

  return next();
};

/**
 * Session Loader Middleware:
 * Checks for `af_session` cookie, verifies SHA-256 hash against database,
 * and sets `c.set('user', user)` & `c.set('session', session)`.
 * Implements a 30-day sliding expiry.
 */
export const sessionMiddleware: MiddlewareHandler<AppEnv> = async (c, next) => {
  const rawToken = getCookie(c, SESSION_COOKIE_NAME);
  if (!rawToken) {
    return next();
  }

  const tokenHash = hashSecret(rawToken);
  const now = new Date();

  const result = await db
    .select({
      session: sessions,
      user: users,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, now)))
    .limit(1);

  if (result.length > 0 && result[0]) {
    const { session, user } = result[0];

    // Deny banned users
    if (user.status === 'banned') {
      return c.json({ ok: false, error: 'Account suspended' }, 403);
    }

    c.set('user', user);
    c.set('session', session);

    // Sliding expiry: extend expiry by 30 days if less than 15 days remaining
    const msRemaining = session.expiresAt.getTime() - now.getTime();
    if (msRemaining < 15 * 24 * 60 * 60 * 1000) {
      const newExpiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
      await db
        .update(sessions)
        .set({ expiresAt: newExpiresAt })
        .where(eq(sessions.id, session.id));
    }
  }

  return next();
};

/**
 * Route guard: requires active authenticated session.
 */
export const requireAuth: MiddlewareHandler<AppEnv> = async (c, next) => {
  const user = c.get('user');
  if (!user) {
    return c.json({ ok: false, error: 'Unauthorized: Authentication required' }, 401);
  }
  return next();
};

/**
 * Route guard: requires specific role (e.g. 'admin' or 'mod').
 */
export function requireRole(allowedRoles: ('member' | 'mod' | 'admin')[]): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const user = c.get('user');
    if (!user || !allowedRoles.includes(user.role)) {
      return c.json({ ok: false, error: 'Forbidden: Insufficient privileges' }, 403);
    }
    return next();
  };
}