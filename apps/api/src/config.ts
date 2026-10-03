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
    SMTP_HOST: z.string().default('smtp.gmail.com'),
    SMTP_PORT: z
      .string()
      .default('587')
      .transform((val) => Number.parseInt(val, 10)),
    SMTP_SECURE: z
      .string()
      .default('false')
      .transform((val) => val === 'true' || val === '1'),
    SMTP_USER: z.string().optional().default(''),
    SMTP_PASS: z.string().optional().default(''),
    SMTP_FROM: z.string().default('AtriaFiles <no-reply@atriafiles.social>'),
    SMTP_REPLY_TO: z.string().default('support@atriafiles.social'),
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
        // Fail production startup if CONTACT_EMAIL, SMTP_FROM, or SMTP_REPLY_TO ends in .edu or .edu.in
        const lowerContact = (data.CONTACT_EMAIL || '').toLowerCase();
        const lowerFrom = (data.SMTP_FROM || '').toLowerCase();
        const lowerReplyTo = (data.SMTP_REPLY_TO || '').toLowerCase();

        const invalidEmail = (emailStr: string) =>
          !emailStr ||
          emailStr.endsWith('.edu') ||
          emailStr.endsWith('.edu.in') ||
          data.ALLOWED_EMAIL_DOMAINS.some((d) => emailStr.endsWith(`@${d}`) || emailStr.endsWith(`.${d}`) || emailStr.includes(`@${d}`));

        if (invalidEmail(lowerContact) || invalidEmail(lowerFrom) || invalidEmail(lowerReplyTo)) {
          return false;
        }

        if (!data.SMTP_USER || !data.SMTP_PASS) {
          return false;
        }
      }
      return true;
    },
    {
      message:
        'CRITICAL SECURITY / LEGAL ERROR: In production mode, CONTACT_EMAIL, SMTP_FROM, and SMTP_REPLY_TO must be present, must NOT end in .edu or .edu.in, and must not match any allowed college domains. SMTP credentials, EMAIL_HMAC_SECRET, and SESSION_SECRET (>= 32 chars) are required.',
    },
  );

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  console.error('❌ FATAL: Environment validation failed:\n', parsedEnv.error.format());
  process.exit(1);
}

export const env = parsedEnv.data;
export type Env = typeof env;
