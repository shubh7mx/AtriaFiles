import { z } from 'zod';
import { avatarConfigSchema } from './avatar/index.js';

export const requestOtpSchema = z.object({
  email: z.string().trim().email('Invalid email address').max(255),
});
export type RequestOtpInput = z.infer<typeof requestOtpSchema>;

export const verifyOtpSchema = z.object({
  email: z.string().trim().email('Invalid email address').max(255),
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'OTP must be exactly 6 digits'),
});
export type VerifyOtpInput = z.infer<typeof verifyOtpSchema>;

export const meResponseSchema = z.object({
  authenticated: z.boolean(),
  user: z
    .object({
      handle: z.string(),
      avatarSeed: z.number().nullable().optional(),
      avatarConfig: avatarConfigSchema.nullable().optional(),
      role: z.enum(['member', 'mod', 'admin']),
      rulesAccepted: z.boolean(),
      canRerollHandle: z.boolean(),
      createdAt: z.string(),
    })
    .nullable(),
});
export type MeResponse = z.infer<typeof meResponseSchema>;
