import { z } from 'zod';

/**
 * Health payload returned by `GET /api/health`.
 *
 * Kept in @atrifiles/shared so the API response and the web app's fetch typing
 * can never drift apart.
 */
export const healthResponseSchema = z.object({
  ok: z.boolean(),
  time: z.string(), // ISO-8601 timestamp
  defaultRooms: z.enum(['ok', 'missing']).default('ok'),
});

export type HealthResponse = z.infer<typeof healthResponseSchema>;