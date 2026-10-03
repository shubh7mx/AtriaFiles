import { z } from 'zod';
import { config as loadDotenv } from 'dotenv';
import { resolve } from 'node:path';

// Read .env from the monorepo root so we don't have to keep duplicate .env files per package.
loadDotenv({ path: resolve(process.cwd(), '../../.env') });
loadDotenv({ path: resolve(process.cwd(), '.env') });

const envSchema = z
  .object({
    PORT: z
      .string()
      .default('3000')
      .transform((val) => {
        const parsed = Number.parseInt(val, 10);
        if (Number.isNaN(parsed) || parsed <= 0 || parsed > 65535) {
          throw new Error(`Invalid PORT: "${val}"`);
        }
        return parsed;
      }),
    WEB_ORIGIN: z.string().url().default('http://localhost:5173'),
    API_ORIGIN: z.string().url().default('http://localhost:3000'),
    DATABASE_URL: z
      .string()
      .default('postgres://atrifiles:atrifiles@localhost:5434/atrifiles'),
    EMAIL_HMAC_SECRET: z.string().min(16).default('dev-only-change-me-email-hmac-secret'),
    SESSION_SECRET: z.string().min(16).default('dev-only-change-me-session-secret'),
    ALLOWED_EMAIL_DOMAINS: z
      .string()
      .default('atria.edu,students.atria.edu,atria.edu.in')
      .transform((str) =>
        str
          .split(',')
          .map((d) => d.trim().toLowerCase())
          .filter((d) => d.length > 0),
      ),
    SMTP_HOST: z.string().default('localhost'),
    SMTP_PORT: z
      .string()
      .default('1025')
      .transform((val) => Number.parseInt(val, 10)),
    SMTP_USER: z.string().optional().default(''),
    SMTP_PASS: z.string().optional().default(''),
    SMTP_FROM: z.string().default('AtriaFiles <no-reply@atriafiles.local>'),
    CONTACT_EMAIL: z.string().default('contact@atriafiles.team'),
    NODE_ENV: z
      .enum(['development', 'test', 'production'])
      .default('development'),
  })
  .refine(
    (data) => {
      if (data.NODE_ENV === 'production') {
        if (
          data.EMAIL_HMAC_SECRET.includes('dev-only') ||
          data.EMAIL_HMAC_SECRET.length < 32
        ) {
          return false;
        }
        if (
          data.SESSION_SECRET.includes('dev-only') ||
          data.SESSION_SECRET.length < 32
        ) {
          return false;
        }
        // Fail production startup if CONTACT_EMAIL is missing, ends in .edu or .edu.in, or uses allowed college domains
        const lowerContact = (data.CONTACT_EMAIL || '').toLowerCase();
        if (
          !lowerContact ||
          lowerContact.endsWith('.edu') ||
          lowerContact.endsWith('.edu.in') ||
          data.ALLOWED_EMAIL_DOMAINS.some((d) => lowerContact.endsWith(`@${d}`) || lowerContact.endsWith(`.${d}`))
        ) {
          return false;
        }
      }
      return true;
    },
    {
      message:
        'CRITICAL SECURITY / LEGAL ERROR: In production mode, CONTACT_EMAIL must be present, must NOT end in .edu or .edu.in, and must not match any allowed college domains. EMAIL_HMAC_SECRET and SESSION_SECRET must also be at least 32 characters.',
    },
  );

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  console.error('❌ FATAL: Environment validation failed:\n', parsedEnv.error.format());
  process.exit(1);
}

export const env = parsedEnv.data;
export type Env = typeof env;
