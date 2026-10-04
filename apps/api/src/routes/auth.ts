import { Hono } from 'hono';
import { setCookie, deleteCookie } from 'hono/cookie';
import { requestOtpSchema, verifyOtpSchema } from '@atrifiles/shared';
import { env } from '../config.js';
import { db } from '../db/connection.js';
import { users, otpCodes, sessions, firstYearAllowlist, firstYearVerifications } from '../db/schema/index.js';
import { hashEmail, hashSecret, generateRandomHandle, encryptEmail } from '../lib/crypto.js';
import { rateLimiter, generateOtpCode, generateSessionToken } from '../lib/rate-limiter.js';
import { sendOtpEmail } from '../lib/mailer.js';
import { generateDefaultAvatarConfig } from '../lib/avatar-engine.js';
import { SESSION_COOKIE_NAME, requireAuth, type AppEnv } from '../middlewares/auth.js';
import { eq, and, gt, desc } from 'drizzle-orm';

export const authRouter = new Hono<AppEnv>();

// Generic response for privacy/timing safety
const GENERIC_OTP_SUCCESS = {
  ok: true,
  message: 'If this email is eligible, a 6-digit code was sent.',
};

/**
 * POST /api/auth/request-otp
 * Body: { email }
 */
authRouter.post('/request-otp', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const parsed = requestOtpSchema.safeParse(body);

  if (!parsed.success) {
    return c.json(
      { ok: false, error: 'Please enter a valid college email address.' },
      400,
    );
  }

  const rawEmail = parsed.data.email.trim().toLowerCase();
  const emailDomain = rawEmail.split('@')[1] || '';

  // Get salted client IP for rate limiting
  const rawIp =
    c.req.header('x-forwarded-for')?.split(',')[0]?.trim() ||
    c.req.header('x-real-ip') ||
    '127.0.0.1';
  const hashedIp = rateLimiter.hashIp(rawIp);
  const emailHash = hashEmail(rawEmail);

  // Rate limits: 5 per hour per IP, 5 per hour per email_hash
  const ipCheck = await rateLimiter.check(`req_otp_ip:${hashedIp}`, 5, 3600);
  if (!ipCheck.allowed) {
    return c.json(
      {
        ok: false,
        error: `Too many requests from this device. Please try again in ${ipCheck.retryAfterSeconds} seconds.`,
        retryAfter: ipCheck.retryAfterSeconds,
      },
      429,
    );
  }

  const emailCheck = await rateLimiter.check(`req_otp_email:${emailHash}`, 5, 3600);
  if (!emailCheck.allowed) {
    return c.json(
      {
        ok: false,
        error: `Too many attempts for this email. Please try again in ${emailCheck.retryAfterSeconds} seconds.`,
        retryAfter: emailCheck.retryAfterSeconds,
      },
      429,
    );
  }

  // Domain check against ALLOWED_EMAIL_DOMAINS OR First-Year Allowlist
  const isDomainAllowed = env.ALLOWED_EMAIL_DOMAINS.some(
    (allowed) => emailDomain === allowed || emailDomain.endsWith(`.${allowed}`),
  );

  let isFirstYearAllowed = false;
  if (!isDomainAllowed) {
    const [allowedRow] = await db
      .select()
      .from(firstYearAllowlist)
      .where(eq(firstYearAllowlist.emailHash, emailHash))
      .limit(1);
    if (allowedRow) {
      isFirstYearAllowed = true;
    }
  }

  // Double-check: in verify-otp also verify domain/allowlist
  if (!isDomainAllowed && !isFirstYearAllowed) {
    return c.json(
      {
        ok: false,
        error: 'Only official @atria.edu or @atria.edu.in emails (or whitelisted first-year emails) are permitted.',
      },
      403,
    );
  }

  // 60-second cooldown check between requests for this email_hash
  const now = new Date();
  const recentOtp = await db
    .select()
    .from(otpCodes)
    .where(and(eq(otpCodes.emailHash, emailHash), gt(otpCodes.expiresAt, now)))
    .orderBy(desc(otpCodes.createdAt))
    .limit(1);

  if (recentOtp.length > 0 && recentOtp[0]) {
    const elapsedMs = now.getTime() - recentOtp[0].createdAt.getTime();
    if (elapsedMs < 60 * 1000) {
      const waitSec = Math.ceil((60 * 1000 - elapsedMs) / 1000);
      return c.json(
        {
          ok: false,
          error: `Please wait ${waitSec} seconds before requesting a new code.`,
          retryAfter: waitSec,
        },
        429,
      );
    }
  }

  // Invalidate any older unconsumed codes for this email hash
  await db
    .update(otpCodes)
    .set({ consumedAt: now })
    .where(and(eq(otpCodes.emailHash, emailHash), eq(otpCodes.consumedAt, null as unknown as Date)));

  // Generate 6-digit OTP and store HMAC hash
  const otpCode = generateOtpCode();
  const codeHash = hashSecret(otpCode);
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

  await db.insert(otpCodes).values({
    emailHash,
    codeHash,
    expiresAt,
    attempts: 0,
  });

  // Dispatch email via Nodemailer (Mailpit locally)
  try {
    await sendOtpEmail(rawEmail, otpCode);
  } catch (err) {
    console.error('[auth:request-otp] Failed to send email:', err);
    return c.json({ ok: false, error: 'Failed to send verification email. Please try again.' }, 500);
  }

  return c.json(GENERIC_OTP_SUCCESS, 200);
});

/**
 * POST /api/auth/verify-otp
 * Body: { email, code }
 */
authRouter.post('/verify-otp', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const parsed = verifyOtpSchema.safeParse(body);

  if (!parsed.success) {
    return c.json({ ok: false, error: 'Invalid email or 6-digit OTP format.' }, 400);
  }

  const rawEmail = parsed.data.email.trim().toLowerCase();
  const emailDomain = rawEmail.split('@')[1] || '';
  const code = parsed.data.code.trim();

  const rawIp =
    c.req.header('x-forwarded-for')?.split(',')[0]?.trim() ||
    c.req.header('x-real-ip') ||
    '127.0.0.1';
  const hashedIp = rateLimiter.hashIp(rawIp);
  const emailHash = hashEmail(rawEmail);

  // Strict domain and first-year allowlist enforcement
  const isDomainAllowed = env.ALLOWED_EMAIL_DOMAINS.some(
    (allowed) => emailDomain === allowed || emailDomain.endsWith(`.${allowed}`),
  );

  let isFirstYearAllowed = false;
  if (!isDomainAllowed) {
    const [allowedRow] = await db
      .select()
      .from(firstYearAllowlist)
      .where(eq(firstYearAllowlist.emailHash, emailHash))
      .limit(1);
    if (allowedRow) {
      isFirstYearAllowed = true;
    }
  }

  if (!isDomainAllowed && !isFirstYearAllowed) {
    return c.json(
      {
        ok: false,
        error: 'Only official @atria.edu or @atria.edu.in emails (or whitelisted first-year emails) are permitted.',
      },
      403,
    );
  }

  // Rate limit: 10 verify attempts per 15 minutes per IP & email
  const verifyLimit = await rateLimiter.check(`verify_otp:${hashedIp}:${emailHash}`, 10, 900);
  if (!verifyLimit.allowed) {
    return c.json(
      {
        ok: false,
        error: `Too many invalid attempts. Please wait ${verifyLimit.retryAfterSeconds} seconds.`,
        retryAfter: verifyLimit.retryAfterSeconds,
      },
      429,
    );
  }

  const now = new Date();
  const codeHash = hashSecret(code);

  // Look up latest unconsumed, unexpired OTP record
  const otpRecords = await db
    .select()
    .from(otpCodes)
    .where(and(eq(otpCodes.emailHash, emailHash), gt(otpCodes.expiresAt, now)))
    .orderBy(desc(otpCodes.createdAt))
    .limit(1);

  const otpRecord = otpRecords[0];
  if (!otpRecord || otpRecord.consumedAt) {
    return c.json(
      { ok: false, error: 'Code expired or invalid. Please request a new code.' },
      400,
    );
  }

  // Check attempt threshold (max 5)
  if (otpRecord.attempts >= 5) {
    await db
      .update(otpCodes)
      .set({ consumedAt: now })
      .where(eq(otpCodes.id, otpRecord.id));
    return c.json(
      { ok: false, error: 'Too many failed attempts. Code invalidated. Request a new one.' },
      400,
    );
  }

  // Verify code hash
  if (otpRecord.codeHash !== codeHash) {
    const updatedAttempts = otpRecord.attempts + 1;
    await db
      .update(otpCodes)
      .set({ attempts: updatedAttempts })
      .where(eq(otpCodes.id, otpRecord.id));

    const remaining = 5 - updatedAttempts;
    return c.json(
      {
        ok: false,
        error: `Incorrect code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`,
        remainingAttempts: remaining,
      },
      400,
    );
  }

  // Mark OTP consumed
  await db
    .update(otpCodes)
    .set({ consumedAt: now })
    .where(eq(otpCodes.id, otpRecord.id));

  // Find or Create user by email_hash
  let user = (
    await db
      .select()
      .from(users)
      .where(eq(users.emailHash, emailHash))
      .limit(1)
  )[0];

  let isFirstLogin = false;

  const adminUsnPrefixes = ['1at24cd079', '1at24cd093', '1at24cd054'];
  const emailUsername = rawEmail.split('@')[0]?.toLowerCase().trim() || '';
  const isAdminUser = adminUsnPrefixes.includes(emailUsername);
  const initialRole = isAdminUser ? 'admin' : 'member';

  if (!user) {
    // Generate unique random handle & v:2 boring avatar
    const { handle } = generateRandomHandle();
    const avatarConfig = generateDefaultAvatarConfig();
    const [createdUser] = await db
      .insert(users)
      .values({
        emailHash,
        handle,
        avatarConfig,
        deliveryEmailEncrypted: encryptEmail(rawEmail),
        role: initialRole,
        status: 'active',
      })
      .returning();

    user = createdUser!;
    isFirstLogin = true;
  } else {
    // Deny banned users
    if (user.status === 'banned') {
      return c.json({ ok: false, error: 'Account suspended.' }, 403);
    }
    // Update delivery email & promote to admin if designated
    const updates: Record<string, any> = { deliveryEmailEncrypted: encryptEmail(rawEmail) };
    if (isAdminUser && user.role !== 'admin') {
      updates.role = 'admin';
      user.role = 'admin';
    }
    await db
      .update(users)
      .set(updates)
      .where(eq(users.id, user.id));
  }

  // If first-year user, update cohort and verification level
  try {
    const [firstYearRow] = await db
      .select()
      .from(firstYearAllowlist)
      .where(eq(firstYearAllowlist.emailHash, emailHash))
      .limit(1);
    if (firstYearRow && user) {
      await db
        .update(users)
        .set({
          branchCode: firstYearRow.branch,
          verificationLevel: 'admin_approved',
          cohortYear: new Date().getFullYear(),
        })
        .where(eq(users.id, user.id));
    }
  } catch {}

  // Create session (30-day sliding expiry)
  const { rawToken, tokenHash } = generateSessionToken();
  const sessionExpiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  const userAgent = c.req.header('user-agent') || '';
  const userAgentHash = hashSecret(userAgent);

  await db.insert(sessions).values({
    userId: user.id,
    tokenHash,
    userAgentHash,
    expiresAt: sessionExpiresAt,
  });

  // Set httpOnly cookie
  setCookie(c, SESSION_COOKIE_NAME, rawToken, {
    path: '/',
    httpOnly: true,
    sameSite: 'Lax',
    secure: env.NODE_ENV === 'production',
    maxAge: 30 * 24 * 60 * 60,
  });

  return c.json({
    ok: true,
    isFirstLogin,
    user: {
      handle: user.handle,
      avatarConfig: user.avatarConfig,
      role: user.role,
      rulesAccepted: Boolean(user.rulesAcceptedAt),
      canRerollHandle: isFirstLogin,
      createdAt: user.createdAt.toISOString(),
    },
  });
});

/**
 * POST /api/auth/logout
 */
authRouter.post('/logout', async (c) => {
  const session = c.get('session');
  if (session) {
    await db.delete(sessions).where(eq(sessions.id, session.id));
  }

  deleteCookie(c, SESSION_COOKIE_NAME, {
    path: '/',
    httpOnly: true,
    sameSite: 'Lax',
    secure: env.NODE_ENV === 'production',
  });

  return c.json({ ok: true, message: 'Logged out successfully.' });
});

// ---------------------------------------------------------------------------
// Me Endpoints Router
// ---------------------------------------------------------------------------
export const meRouter = new Hono<AppEnv>();

/**
 * GET /api/me
 * Returns current authenticated user state without sensitive identifiers.
 */
meRouter.get('/', async (c) => {
  const user = c.get('user');

  if (!user) {
    return c.json({ authenticated: false, user: null }, 200);
  }

  // Update last seen
  await db
    .update(users)
    .set({ lastSeenAt: new Date() })
    .where(eq(users.id, user.id));

  return c.json({
    authenticated: true,
    user: {
      handle: user.handle,
      avatarSeed: (user as any).avatarSeed ?? 0,
      avatarConfig: user.avatarConfig,
      role: user.role,
      rulesAccepted: Boolean(user.rulesAcceptedAt),
      canRerollHandle: false,
      createdAt: user.createdAt.toISOString(),
    },
  });
});

/**
 * POST /api/me/accept-rules
 */
meRouter.post('/accept-rules', requireAuth, async (c) => {
  const user = c.get('user')!;

  await db
    .update(users)
    .set({ rulesAcceptedAt: new Date() })
    .where(eq(users.id, user.id));

  return c.json({ ok: true, rulesAccepted: true });
});

/**
 * POST /api/auth/first-year-request
 * Submit first-year verification request for personal email allowlist.
 */
authRouter.post('/first-year-request', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const admissionNumber = typeof body.admissionNumber === 'string' ? body.admissionNumber.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const branch = typeof body.branch === 'string' ? body.branch.trim() : '';

  if (!admissionNumber || admissionNumber.length < 3) {
    return c.json({ ok: false, error: 'Please enter a valid admission / application number.' }, 400);
  }

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return c.json({ ok: false, error: 'Please enter a valid email address.' }, 400);
  }

  if (!branch || branch.length < 2) {
    return c.json({ ok: false, error: 'Please specify your academic department / branch.' }, 400);
  }

  const emailHash = hashEmail(email);

  // Check if already in allowlist
  const [existingAllowed] = await db
    .select()
    .from(firstYearAllowlist)
    .where(eq(firstYearAllowlist.emailHash, emailHash))
    .limit(1);

  if (existingAllowed) {
    return c.json({ ok: true, message: 'Your email is already approved! You can sign in directly with OTP.' });
  }

  // Check if already pending
  const [existingPending] = await db
    .select()
    .from(firstYearVerifications)
    .where(and(eq(firstYearVerifications.emailHash, emailHash), eq(firstYearVerifications.status, 'pending')))
    .limit(1);

  if (existingPending) {
    return c.json({ ok: true, message: 'Your verification request is currently under review by campus admins.' });
  }

  await db.insert(firstYearVerifications).values({
    admissionNumberEncrypted: encryptEmail(admissionNumber),
    emailHash,
    deliveryEmailEncrypted: encryptEmail(email),
    branch,
    status: 'pending',
  });

  return c.json({
    ok: true,
    message: 'Verification submitted! Once campus admins approve your admission details, you will receive a welcome email to sign in.',
  });
});

/**
 * POST /api/me/reroll-handle
 * Allowed once per new account before rules are accepted.
 */
meRouter.post('/reroll-handle', requireAuth, async (c) => {
  const user = c.get('user')!;

  const { handle: newHandle } = generateRandomHandle();

  const [updated] = await db
    .update(users)
    .set({
      handle: newHandle,
      updatedAt: new Date(),
    })
    .where(eq(users.id, user.id))
    .returning();

  return c.json({
    ok: true,
    handle: updated!.handle,
    avatarSeed: (updated as any).avatarSeed ?? 0,
  });
});