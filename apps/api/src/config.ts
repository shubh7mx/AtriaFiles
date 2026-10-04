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
    SITE_URL: z.string().url().default('https://atriafiles.social'),
    WEB_ORIGIN: z.string().default('http://localhost:5173'),
    ALLOWED_ORIGINS: z
      .string()
      .default('http://localhost:5173,http://localhost:3000,https://atriafiles.social,https://www.atriafiles.social,https://beta.atriafiles.social')
      .transform((str) =>
        str
          .split(',')
          .map((o) => o.trim().replace(/\/+$/, ''))
          .filter((o) => o.length > 0),
      ),
    ALLOWED_HOSTS: z
      .string()
      .default('localhost,127.0.0.1,atriafiles.social,www.atriafiles.social,beta.atriafiles.social')
      .transform((str) =>
        str
          .split(',')
          .map((h) => h.trim().toLowerCase())
          .filter((h) => h.length > 0),
      ),
    ALLOW_INDEXING: z
      .string()
      .optional()
      .default('false')
      .transform((val) => val === 'true' || val === '1'),
    ALLOW_LEGAL_DRAFT: z
      .string()
      .optional()
      .default('false')
      .transform((val) => val === 'true' || val === '1'),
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
    CONTACT_EMAIL: z.string().default('contact@atriafiles.social'),
    SECURITY_CONTACT_EMAIL: z.string().default('security@atriafiles.social'),
    OPERATOR_NAME: z.string().default('AtriaFiles Team'),
    GRIEVANCE_OFFICER_NAME: z.string().default('Grievance Officer'),
    GRIEVANCE_EMAIL: z.string().default('grievance@atriafiles.social'),
    JURISDICTION_CITY: z.string().default('Bengaluru, India'),
    NODE_ENV: z
      .enum(['development', 'test', 'production'])
      .default('development'),
    APP_ENV: z
      .enum(['development', 'preview', 'production'])
      .default('development'),
    VOICE_ENABLED: z
      .string()
      .optional()
      .default('false')
      .transform((val) => val === 'true' || val === '1'),
    LIVEKIT_URL: z.string().optional().default('ws://localhost:7880'),
    LIVEKIT_API_KEY: z.string().optional().default('devkey'),
    LIVEKIT_API_SECRET: z.string().optional().default('secretdevkey12345678901234567890'),
  })
  .refine(
    (data) => {
      if (data.NODE_ENV === 'production') {
        if (
          data.EMAIL_HMAC_SECRET.includes('dev-only') ||
          data.EMAIL_HMAC_SECRET.length < 32 ||
          data.SESSION_SECRET.includes('dev-only') ||
          data.SESSION_SECRET.length < 32
        ) {
          return false;
        }

        // Refuse combining ALLOW_LEGAL_DRAFT=true with ALLOW_INDEXING=true
        if (data.ALLOW_LEGAL_DRAFT && data.ALLOW_INDEXING) {
          return false;
        }

        // Fail production startup if contact/from/reply emails end in .edu or .edu.in
        const lowerContact = (data.CONTACT_EMAIL || '').toLowerCase();
        const lowerSecurity = (data.SECURITY_CONTACT_EMAIL || '').toLowerCase();
        const lowerFrom = (data.SMTP_FROM || '').toLowerCase();
        const lowerReplyTo = (data.SMTP_REPLY_TO || '').toLowerCase();
        const lowerGrievance = (data.GRIEVANCE_EMAIL || '').toLowerCase();

        const invalidEmail = (emailStr: string) =>
          !emailStr ||
          emailStr.endsWith('.edu') ||
          emailStr.endsWith('.edu.in') ||
          data.ALLOWED_EMAIL_DOMAINS.some((d) => emailStr.endsWith(`@${d}`) || emailStr.endsWith(`.${d}`) || emailStr.includes(`@${d}`));

        if (
          invalidEmail(lowerContact) ||
          invalidEmail(lowerSecurity) ||
          invalidEmail(lowerFrom) ||
          invalidEmail(lowerReplyTo) ||
          invalidEmail(lowerGrievance)
        ) {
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
        'CRITICAL SECURITY / LEGAL ERROR: In production mode, CONTACT_EMAIL, SECURITY_CONTACT_EMAIL, SMTP_FROM, and SMTP_REPLY_TO must be present, must NOT end in .edu or .edu.in, and must not match any allowed college domains. SMTP credentials, EMAIL_HMAC_SECRET, and SESSION_SECRET (>= 32 chars) are required. ALLOW_LEGAL_DRAFT cannot be enabled when ALLOW_INDEXING is true.',
    },
  );

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  console.error('❌ FATAL: Environment validation failed:\n', parsedEnv.error.format());
  process.exit(1);
}

export const env = parsedEnv.data;
export type Env = typeof env;
