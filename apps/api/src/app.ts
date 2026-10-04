import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { type HealthResponse, healthResponseSchema } from '@atrifiles/shared';
import { env } from './config.js';
import { csrfProtection, sessionMiddleware } from './middlewares/auth.js';
import { securityHeadersMiddleware } from './middlewares/security-headers.js';
import { requestSizeLimiter } from './middlewares/request-limiter.js';
import { structuredLogger } from './middlewares/structured-logger.js';
import { authRouter, meRouter } from './routes/auth.js';
import { usersRouter } from './routes/users.js';
import { settingsRouter } from './routes/settings.js';
import { statsRouter } from './routes/stats.js';
import { shareRouter } from './routes/share.js';
import { unifiedReportRouter } from './routes/unified-reports.js';
import { roomsRouter } from './routes/rooms.js';
import {
  confessionsRouter,
  reactionsRouter,
  modRouter,
  userConfessionsRouter,
} from './routes/confessions.js';
import { collabRouter, userCollabRouter } from './routes/collab.js';
import { modAndReportsRouter, adminModRouter } from './routes/moderation.js';
import { roomRequestsRouter, adminRoomsRouter } from './routes/admin-rooms.js';
import { dmRouter } from './routes/dm.js';
import { notificationsRouter, dailyPromptRouter } from './routes/notifications.js';
import { adminRouter } from './routes/admin-panel.js';
import { grievanceRouter } from './routes/grievance.js';
import { feedbackRouter } from './routes/feedback.js';
import { voiceRouter } from './routes/voice.js';
import { stagesRouter } from './routes/stages.js';
import { pairsRouter } from './routes/pairs.js';
import { mediaRouter } from './routes/media.js';
import { clientLogRouter } from './routes/client-log.js';
import { transparencyRouter } from './routes/transparency.js';
import { flagsRouter } from './routes/flags.js';
import { homeRouter } from './routes/home.js';
import { verifyDefaultRoomsHealth } from './lib/default-rooms.js';

export function createApp() {
  const app = new Hono();

  // 1. Structured JSON Request Logger (Never logs emails, tokens, or bodies)
  app.use('*', structuredLogger);

  // 2. Global Security Headers (CSP, HSTS, X-Content-Type-Options, Permissions-Policy, Frame-Ancestors)
  app.use('*', securityHeadersMiddleware);

  // 3. Host Header Validation & Indexing Policy
  app.use('*', async (c, next) => {
    const rawHost = c.req.header('host') || '';
    const host = rawHost.split(':')[0]?.toLowerCase() || '';

    // Allow internal loopback hosts (for Docker healthchecks and container networking)
    const isLoopback = host === 'localhost' || host === '127.0.0.1' || host === 'api';

    // If host header is provided, validate against ALLOWED_HOSTS (421 Misdirected Request)
    if (host && !isLoopback && !env.ALLOWED_HOSTS.includes(host)) {
      return c.text('Misdirected Request', 421);
    }

    // Indexing header: noindex on non-production, beta host, or when ALLOW_INDEXING=false
    if (!env.ALLOW_INDEXING || host === 'beta.atriafiles.social') {
      c.header('X-Robots-Tag', 'noindex, nofollow, noarchive, nosnippet');
    }

    return next();
  });

  // 4. Global Request Body Size Limiter (100KB max payload)
  app.use('/api/*', requestSizeLimiter(100 * 1024));

  // 5. CORS: Check against ALLOWED_ORIGINS with credentials enabled
  app.use(
    '/api/*',
    cors({
      origin: (origin) => {
        if (!origin) return env.ALLOWED_ORIGINS[0] || '*';
        const clean = origin.replace(/\/+$/, '');
        return env.ALLOWED_ORIGINS.includes(clean) ? origin : null;
      },
      allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'x-request-id'],
      credentials: true,
      maxAge: 86400,
    }),
  );

  // 6. CSRF origin verification on non-GET endpoints & session cookie parsing
  app.use('/api/*', csrfProtection);
  app.use('/api/*', sessionMiddleware);

  // Health check
  app.get('/api/health', async (c) => {
    const defaultRoomsOk = await verifyDefaultRoomsHealth();
    const payload: HealthResponse = {
      ok: true,
      time: new Date().toISOString(),
      defaultRooms: defaultRoomsOk ? 'ok' : 'missing',
    };
    const validated = healthResponseSchema.parse(payload);
    return c.json(validated, 200);
  });

  // API Routes
  app.route('/api/auth', authRouter);
  app.route('/api/users', usersRouter);
  app.route('/api/settings', settingsRouter);
  app.route('/api/me', statsRouter);
  app.route('/api', shareRouter);
  app.route('/api/reports', unifiedReportRouter);
  app.route('/api/me', meRouter);
  app.route('/api/me', userConfessionsRouter);
  app.route('/api/me', userCollabRouter);
  app.route('/api/rooms', roomsRouter);
  app.route('/api/confessions', confessionsRouter);
  app.route('/api/reactions', reactionsRouter);
  app.route('/api/collab', collabRouter);
  app.route('/api/reports', modAndReportsRouter);
  app.route('/api/room-requests', roomRequestsRouter);
  app.route('/api/admin/rooms', adminRoomsRouter);
  app.route('/api/dm', dmRouter);
  app.route('/api/notifications', notificationsRouter);
  app.route('/api/daily-prompt', dailyPromptRouter);
  app.route('/api/mod', modRouter);
  app.route('/api/mod', adminModRouter);
  app.route('/api/admin', adminRouter);
  app.route('/api/reports', grievanceRouter);
  app.route('/api/feedback', feedbackRouter);
  app.route('/api/collab', collabRouter);
  app.route('/api/voice', voiceRouter);
  app.route('/api/stages', stagesRouter);
  app.route('/api/pairs', pairsRouter);
  app.route('/api/media', mediaRouter);
  app.route('/api/client-log', clientLogRouter);
  app.route('/api/transparency', transparencyRouter);
  app.route('/api/flags', flagsRouter);
  app.route('/api/home', homeRouter);

  // Top-level 404 for unmatched /api routes
  app.notFound((c) => {
    return c.json({ ok: false, error: 'Not Found' }, 404);
  });

  return app;
}
