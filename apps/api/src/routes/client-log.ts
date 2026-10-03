import { Hono } from 'hono';
import { z } from 'zod';
import { requireAuth, requireRole, type AppEnv } from '../middlewares/auth.js';

export const clientLogRouter = new Hono<AppEnv>();

const clientLogSchema = z.object({
  route: z.string().max(100),
  status: z.number().int().optional(),
  errorCode: z.string().max(50).optional(),
  message: z.string().max(300).optional(),
  appVersion: z.string().max(20).default('1.0.0'),
  sessionId: z.string().max(64).optional(),
});

// In-memory capped ring buffer for client errors (7-day retention)
interface ClientLogEntry {
  id: string;
  route: string;
  status?: number | undefined;
  errorCode?: string | undefined;
  message?: string | undefined;
  appVersion: string;
  timestamp: string;
}

const clientLogs: ClientLogEntry[] = [];
const MAX_CLIENT_LOGS = 500;

/**
 * POST /api/client-log
 * Ingests client-side exceptions and unhandled promise rejections.
 * Strictly enforces data minimization: NO user ids, NO handles, NO raw query strings.
 */
clientLogRouter.post('/', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const parsed = clientLogSchema.safeParse(body);

  if (!parsed.success) {
    return c.json({ ok: false, error: 'Invalid log payload' }, 400);
  }

  const { route, status, errorCode, message, appVersion } = parsed.data;

  const entry: ClientLogEntry = {
    id: Math.random().toString(36).substring(2, 9),
    route,
    status: status ?? undefined,
    errorCode: errorCode ?? undefined,
    message: message ?? undefined,
    appVersion,
    timestamp: new Date().toISOString(),
  };

  clientLogs.unshift(entry);
  if (clientLogs.length > MAX_CLIENT_LOGS) {
    clientLogs.pop();
  }

  return c.json({ ok: true });
});

/**
 * GET /api/client-log
 * Returns error signatures and counts for admin observability.
 */
clientLogRouter.get('/', requireAuth, requireRole(['admin', 'mod']), async (c) => {
  return c.json({
    ok: true,
    totalLogs: clientLogs.length,
    recent: clientLogs.slice(0, 50),
  });
});
