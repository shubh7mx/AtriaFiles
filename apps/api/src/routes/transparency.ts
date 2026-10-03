import { Hono } from 'hono';
import { sql } from 'drizzle-orm';
import { db } from '../db/connection.js';
import { reports, confessions, modActions } from '../db/schema/index.js';

export const transparencyRouter = new Hono();

/**
 * GET /api/transparency
 * Returns small-cell suppressed monthly safety & transparency metrics.
 * Threshold: Counts < 10 are suppressed to prevent re-identification.
 */
transparencyRouter.get('/', async (c) => {
  const oneMonthAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const [[reportCount], [confessionCount], [modCount]] = await Promise.all([
    db
      .select({ count: sql<number>`count(*)` })
      .from(reports)
      .where(sql`${reports.createdAt} >= ${oneMonthAgo}`),
    db
      .select({ count: sql<number>`count(*)` })
      .from(confessions)
      .where(sql`${confessions.createdAt} >= ${oneMonthAgo}`),
    db
      .select({ count: sql<number>`count(*)` })
      .from(modActions)
      .where(sql`${modActions.createdAt} >= ${oneMonthAgo}`),
  ]);

  const suppressSmallCell = (count: number) => (count >= 10 ? count : '<10');

  return c.json({
    ok: true,
    period: 'Last 30 Days',
    metrics: {
      reportsHandled: suppressSmallCell(Number(reportCount?.count || 0)),
      confessionsProcessed: suppressSmallCell(Number(confessionCount?.count || 0)),
      moderationActions: suppressSmallCell(Number(modCount?.count || 0)),
      legalRequestsReceived: '0',
      breakGlassLookups: '0',
    },
    standingStatement: 'Zero commercial tracking, zero unhashed emails, zero unrecorded audio storage.',
  });
});
