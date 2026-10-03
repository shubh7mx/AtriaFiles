import { Hono } from 'hono';
import { z } from 'zod';
import { db } from '../db/connection.js';
import { reports, modActions } from '../db/schema/index.js';
import { sendOtpEmail } from '../lib/mailer.js';

export const grievanceRouter = new Hono();

const grievanceSubmitSchema = z.object({
  ticketType: z.enum(['general', 'urgent_imagery', 'impersonation', 'copyright']),
  targetUrl: z.string().optional(),
  replyEmail: z.string().email(),
  details: z.string().min(10),
});

grievanceRouter.post('/grievance', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const parsed = grievanceSubmitSchema.safeParse(body);

  if (!parsed.success) {
    return c.json({ ok: false, error: 'Please provide valid complaint details and email.' }, 400);
  }

  const { ticketType, targetUrl, replyEmail, details } = parsed.data;
  const isUrgent = ticketType === 'urgent_imagery' || ticketType === 'impersonation';

  // SLA: 24h ack/removal for urgent, 15d for standard
  const now = new Date();
  const ackDue = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const resolveDue = new Date(now.getTime() + (isUrgent ? 1 : 15) * 24 * 60 * 60 * 1000);

  // Ingest as high-priority statutory report
  const [createdReport] = await db
    .insert(reports)
    .values({
      targetType: 'grievance',
      targetId: targetUrl || 'global',
      reason: isUrgent ? 'harassment' : 'spam',
      details: `[GRIEVANCE - ${ticketType.toUpperCase()}] Reply: ${replyEmail}\n\n${details}`,
      reporterWeight: isUrgent ? 150 : 100,
      status: 'open',
    })
    .returning();

  // Dispatch statutory acknowledgment email to complainant
  try {
    await sendOtpEmail(
      replyEmail,
      `Your Grievance Ticket (${createdReport!.id.slice(0, 8)}) is registered. Acknowledgment SLA: 24h.`,
    );
  } catch {
    // Non-blocking mail fallback
  }

  return c.json({
    ok: true,
    ticketId: createdReport!.id,
    ackDue: ackDue.toISOString(),
    resolveDue: resolveDue.toISOString(),
    isUrgent,
  });
});
