import nodemailer, { type Transporter } from 'nodemailer';
import { env } from '../config.js';

let transporterInstance: Transporter | null = null;

// In-memory test email queue for test mode / Playwright
export interface TestSentMail {
  to: string;
  subject: string;
  text?: string | undefined;
  html?: string | undefined;
  sentAt: number;
}
export const testSentMails: TestSentMail[] = [];

/**
 * Returns the singleton Nodemailer transporter.
 * Uses pooled connections with 10s connection timeout.
 * In test mode, uses jsonTransport so tests can inspect dispatched messages.
 * Throws a loud fatal error if jsonTransport is attempted in production.
 */
export function getMailer(): Transporter {
  if (!transporterInstance) {
    if (env.NODE_ENV === 'test') {
      if (process.env.NODE_ENV === 'production') {
        throw new Error('SECURITY FATAL: jsonTransport is strictly prohibited in production mode.');
      }
      transporterInstance = nodemailer.createTransport({
        jsonTransport: true,
      });
      return transporterInstance;
    }

    const isSecure = env.SMTP_SECURE || env.SMTP_PORT === 465;

    transporterInstance = nodemailer.createTransport({
      pool: true,
      maxConnections: 5,
      maxMessages: 100,
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: isSecure,
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 15000,
      auth:
        env.SMTP_USER && env.SMTP_PASS
          ? {
              user: env.SMTP_USER,
              pass: env.SMTP_PASS,
            }
          : undefined,
      tls: {
        rejectUnauthorized: env.NODE_ENV === 'production',
      },
    });
  }
  return transporterInstance;
}

/**
 * Verifies SMTP transport connectivity on server startup.
 * In production, failures abort startup with process.exit(1).
 */
export async function verifyMailerTransport(): Promise<boolean> {
  if (env.NODE_ENV === 'test') {
    console.log('[mailer] Test mode active — using in-memory mock transport.');
    return true;
  }

  const mailer = getMailer();
  try {
    console.log(`[mailer] Verifying SMTP connection to ${env.SMTP_HOST}:${env.SMTP_PORT}...`);
    await mailer.verify();
    console.log(`✅ [mailer] SMTP transport verified and ready (${env.SMTP_HOST}:${env.SMTP_PORT}).`);
    return true;
  } catch (err: any) {
    const redactedError = redactEmailInString(err?.message || String(err));
    console.error(`❌ [mailer] SMTP transport verification failed: ${redactedError}`);

    if (env.NODE_ENV === 'production') {
      console.error('FATAL: Refusing to start in production with broken or unreachable SMTP server.');
      process.exit(1);
    }
    return false;
  }
}

/**
 * Redacts any email address pattern from logs or error outputs.
 */
function redactEmailInString(str: string): string {
  return str.replace(/([a-zA-Z0-9._%+-]+)@([a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/g, '***@***');
}

/**
 * In-memory retry dispatch with backoff (1s, 3s, 10s + jitter)
 */
async function sendWithRetry(
  mailOptions: {
    from: string;
    to: string;
    replyTo?: string;
    subject: string;
    text: string;
    html?: string;
  },
  maxAttempts = 3,
): Promise<{ ok: boolean; messageId?: string; error?: string }> {
  if (env.NODE_ENV === 'test') {
    testSentMails.push({
      to: mailOptions.to,
      subject: mailOptions.subject,
      text: mailOptions.text,
      html: mailOptions.html,
      sentAt: Date.now(),
    });
    return { ok: true, messageId: `test-${Date.now()}` };
  }

  const mailer = getMailer();
  const delays = [1000, 3000, 10000];

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const info = await mailer.sendMail(mailOptions);
      return { ok: true, messageId: info.messageId };
    } catch (err: any) {
      const safeError = redactEmailInString(err?.message || 'SMTP delivery failure');
      console.warn(`[mailer] Delivery attempt ${attempt}/${maxAttempts} failed: ${safeError}`);

      if (attempt < maxAttempts) {
        const baseDelay = delays[attempt - 1] || 3000;
        const jitter = Math.floor(Math.random() * (baseDelay * 0.2));
        await new Promise((r) => setTimeout(r, baseDelay + jitter));
      } else {
        return { ok: false, error: "Couldn't send, please try again." };
      }
    }
  }

  return { ok: false, error: "Couldn't send, please try again." };
}

/**
 * Dark theme HTML wrapper matching the AtriaFiles Enclave design tokens
 */
function buildEnclaveEmailHtml(params: {
  eyebrow: string;
  title: string;
  bodyHtml: string;
  footerNotice?: string;
}): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${params.title}</title>
  <style>
    body {
      margin: 0;
      padding: 0;
      background-color: #07070A;
      color: #ECECF1;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      -webkit-font-smoothing: antialiased;
    }
    .wrapper {
      width: 100%;
      table-layout: fixed;
      background-color: #07070A;
      padding: 40px 16px;
    }
    .container {
      max-width: 520px;
      margin: 0 auto;
      background-color: #121218;
      border: 1px solid rgba(255, 255, 255, 0.12);
      border-radius: 16px;
      padding: 32px 28px;
      box-shadow: 0 16px 40px rgba(0, 0, 0, 0.8), 0 0 24px rgba(229, 32, 47, 0.15);
    }
    .brand-eyebrow {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.08em;
      color: #E5202F;
      text-transform: uppercase;
      margin-bottom: 8px;
    }
    .title {
      font-size: 24px;
      font-weight: 700;
      color: #FFFFFF;
      margin: 0 0 12px 0;
      letter-spacing: -0.02em;
    }
    .desc {
      font-size: 14px;
      line-height: 1.6;
      color: #8E8E9A;
      margin: 0 0 20px 0;
    }
    .code-box {
      background-color: rgba(0, 0, 0, 0.6);
      border: 1px solid rgba(229, 32, 47, 0.35);
      border-radius: 12px;
      padding: 20px;
      text-align: center;
      margin: 20px 0;
    }
    .otp-code {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 34px;
      font-weight: 800;
      letter-spacing: 0.25em;
      color: #FFFFFF;
      text-shadow: 0 0 16px rgba(229, 32, 47, 0.6);
      padding-left: 0.25em;
    }
    .expiry {
      font-size: 11px;
      color: #8E8E9A;
      margin-top: 8px;
      font-weight: 600;
      letter-spacing: 0.04em;
    }
    .footer-text {
      font-size: 11px;
      line-height: 1.5;
      color: #63636E;
      margin-top: 24px;
      border-top: 1px solid rgba(255, 255, 255, 0.08);
      padding-top: 16px;
    }
  </style>
</head>
<body>
  <div class="wrapper">
    <div class="container">
      <div class="brand-eyebrow">${params.eyebrow}</div>
      <h1 class="title">${params.title}</h1>
      ${params.bodyHtml}
      <div class="footer-text">
        ${params.footerNotice || 'Independent student project. Not affiliated with Atria Institute of Technology, Atria University or any other institution.'}
      </div>
    </div>
  </div>
</body>
</html>`;
}

/**
 * 1. Sign-In Verification OTP Email
 */
export async function sendOtpEmail(toEmail: string, code: string): Promise<{ ok: boolean; error?: string }> {
  const textContent = [
    'Your AtriaFiles login code:',
    '',
    `   ${code}`,
    '',
    'This code expires in 10 minutes (One-time use only).',
    'If you did not request this, you can safely ignore this email.',
    '',
    '-- AtriaFiles (Atria College Anonymous Network)',
    'Independent student project. Not affiliated with any institution.',
  ].join('\n');

  const bodyHtml = `
    <p class="desc">
      Use this single-use code to authenticate into AtriaFiles. We only store a scrambled hash of your email, never the address itself.
    </p>

    <div class="code-box">
      <div class="otp-code">${code}</div>
      <div class="expiry">EXPIRES IN 10 MINUTES &bull; ONE-TIME USE ONLY</div>
    </div>

    <p class="desc" style="font-size: 12px; margin-bottom: 0;">
      If you did not request this login code, you can safely ignore this email.
    </p>
  `;

  const htmlContent = buildEnclaveEmailHtml({
    eyebrow: 'ENCLAVE AUTHENTICATION',
    title: 'Your Access Code',
    bodyHtml,
  });

  return await sendWithRetry({
    from: env.SMTP_FROM,
    to: toEmail,
    replyTo: env.SMTP_REPLY_TO,
    subject: `AtriaFiles Verification Code: ${code}`,
    text: textContent,
    html: htmlContent,
  });
}

/**
 * 2. Grievance Acknowledgment Email
 */
export async function sendGrievanceAckEmail(
  toEmail: string,
  ticketId: string,
  ticketType: string,
  slaHours: number,
): Promise<{ ok: boolean; error?: string }> {
  const textContent = [
    `AtriaFiles Grievance Acknowledgment (Ticket #${ticketId.slice(0, 8)})`,
    '',
    `Your statutory complaint regarding "${ticketType}" has been registered.`,
    `Acknowledgment SLA: 24 hours. Action resolution deadline: within ${slaHours} hours.`,
    '',
    'Safety & Grievance Desk, AtriaFiles',
    'Independent student project. Not affiliated with any institution.',
  ].join('\n');

  const bodyHtml = `
    <p class="desc">
      Your formal grievance regarding <strong>${ticketType}</strong> has been registered with our Safety Desk.
    </p>

    <div class="code-box" style="text-align: left; padding: 16px;">
      <div style="font-size: 13px; color: #FFFFFF; font-weight: bold; margin-bottom: 4px;">TICKET REFERENCE</div>
      <div style="font-family: monospace; font-size: 16px; color: #E5202F; font-weight: bold;">${ticketId}</div>
      <div class="expiry" style="margin-top: 8px;">STATUTORY SLA: RESOLUTION WITHIN ${slaHours} HOURS</div>
    </div>

    <p class="desc" style="font-size: 12px; margin-bottom: 0;">
      Our team is reviewing the matter. You will receive a resolution notice at this email once complete.
    </p>
  `;

  const htmlContent = buildEnclaveEmailHtml({
    eyebrow: 'STATUTORY REDRESSAL',
    title: 'Grievance Acknowledged',
    bodyHtml,
  });

  return await sendWithRetry({
    from: env.SMTP_FROM,
    to: toEmail,
    replyTo: env.SMTP_REPLY_TO,
    subject: `Grievance Acknowledged: Ticket #${ticketId.slice(0, 8)}`,
    text: textContent,
    html: htmlContent,
  });
}

/**
 * 3. Grievance Resolution Email
 */
export async function sendGrievanceResolutionEmail(
  toEmail: string,
  ticketId: string,
  resolutionSummary: string,
): Promise<{ ok: boolean; error?: string }> {
  const textContent = [
    `AtriaFiles Grievance Resolution (Ticket #${ticketId.slice(0, 8)})`,
    '',
    `Your ticket has been reviewed and resolved.`,
    `Resolution Summary: ${resolutionSummary}`,
    '',
    'Safety & Grievance Desk, AtriaFiles',
  ].join('\n');

  const bodyHtml = `
    <p class="desc">
      Your grievance (Ticket <strong>#${ticketId.slice(0, 8)}</strong>) has been reviewed by the safety officer and resolved.
    </p>

    <div class="code-box" style="text-align: left; padding: 16px;">
      <div style="font-size: 12px; color: #30D158; font-weight: bold; margin-bottom: 6px;">RESOLUTION OUTCOME</div>
      <div style="font-size: 13px; color: #ECECF1; line-height: 1.5;">${resolutionSummary}</div>
    </div>
  `;

  const htmlContent = buildEnclaveEmailHtml({
    eyebrow: 'REDRESSAL RESOLUTION',
    title: 'Grievance Decision',
    bodyHtml,
  });

  return await sendWithRetry({
    from: env.SMTP_FROM,
    to: toEmail,
    replyTo: env.SMTP_REPLY_TO,
    subject: `Grievance Decision: Ticket #${ticketId.slice(0, 8)}`,
    text: textContent,
    html: htmlContent,
  });
}

/**
 * 4. DM / Pair Request Received Notification Email
 */
export async function sendDmRequestEmail(
  toEmail: string,
  fromHandle: string,
  initialSnippet?: string,
): Promise<{ ok: boolean; error?: string }> {
  const snippet = initialSnippet ? `"${initialSnippet}"` : 'wants to connect with you in a private 1-on-1 thread.';
  const textContent = [
    `New Pair Request from @${fromHandle}`,
    '',
    `@${fromHandle} sent you a private pair request on AtriaFiles:`,
    `   ${snippet}`,
    '',
    'Open https://beta.atriafiles.social/messages to accept or dismiss.',
    '',
    '-- AtriaFiles',
  ].join('\n');

  const bodyHtml = `
    <p class="desc">
      <strong>@${fromHandle}</strong> has requested to pair with you for private 1-on-1 messaging.
    </p>
    ${
      initialSnippet
        ? `<div class="code-box" style="text-align: left; padding: 14px; font-style: italic; color: #ECECF1; font-size: 13px;">
            &ldquo;${initialSnippet}&rdquo;
          </div>`
        : ''
    }
    <div style="text-align: center; margin: 24px 0 12px 0;">
      <a href="https://beta.atriafiles.social/messages" style="background-color: #E5202F; color: #FFFFFF; font-weight: bold; text-decoration: none; padding: 12px 24px; border-radius: 10px; font-size: 13px; display: inline-block;">
        View &amp; Reply in Messages
      </a>
    </div>
  `;

  const htmlContent = buildEnclaveEmailHtml({
    eyebrow: 'DIRECT MESSAGES',
    title: `New Pair Request from @${fromHandle}`,
    bodyHtml,
  });

  return await sendWithRetry({
    from: env.SMTP_FROM,
    to: toEmail,
    replyTo: env.SMTP_REPLY_TO,
    subject: `[AtriaFiles] New Pair Request from @${fromHandle}`,
    text: textContent,
    html: htmlContent,
  });
}

/**
 * 5. DM / Pair Request Accepted Email
 */
export async function sendDmAcceptedEmail(
  toEmail: string,
  pairedHandle: string,
): Promise<{ ok: boolean; error?: string }> {
  const textContent = [
    `Pair Request Accepted by @${pairedHandle}!`,
    '',
    `@${pairedHandle} accepted your pair request. Your private 1-on-1 thread is now open.`,
    '',
    'Open https://beta.atriafiles.social/messages to start chatting.',
    '',
    '-- AtriaFiles',
  ].join('\n');

  const bodyHtml = `
    <p class="desc">
      Great news! <strong>@${pairedHandle}</strong> accepted your pair request. Your mutual 1-on-1 conversation thread is now unlocked.
    </p>
    <div style="text-align: center; margin: 24px 0 12px 0;">
      <a href="https://beta.atriafiles.social/messages" style="background-color: #E5202F; color: #FFFFFF; font-weight: bold; text-decoration: none; padding: 12px 24px; border-radius: 10px; font-size: 13px; display: inline-block;">
        Open Conversation
      </a>
    </div>
  `;

  const htmlContent = buildEnclaveEmailHtml({
    eyebrow: 'PAIR UNLOCKED',
    title: `@${pairedHandle} Accepted Your Request`,
    bodyHtml,
  });

  return await sendWithRetry({
    from: env.SMTP_FROM,
    to: toEmail,
    replyTo: env.SMTP_REPLY_TO,
    subject: `[AtriaFiles] @${pairedHandle} accepted your pair request`,
    text: textContent,
    html: htmlContent,
  });
}

/**
 * 6. Popular Confession Trending Email
 */
export async function sendConfessionPopularEmail(
  toEmail: string,
  snippet: string,
  score: number,
  commentCount: number,
): Promise<{ ok: boolean; error?: string }> {
  const textContent = [
    `🔥 Your confession is trending on AtriaFiles!`,
    '',
    `Your confession has gathered ${score} upvotes and ${commentCount} comments:`,
    `   "${snippet}"`,
    '',
    'Check out the campus reactions: https://beta.atriafiles.social/confessions',
    '',
    '-- AtriaFiles',
  ].join('\n');

  const bodyHtml = `
    <p class="desc">
      Your anonymous confession is gaining high engagement across campus right now with <strong>${score} upvotes</strong> and <strong>${commentCount} comments</strong>!
    </p>
    <div class="code-box" style="text-align: left; padding: 14px; color: #ECECF1; font-size: 13px;">
      &ldquo;${snippet}&rdquo;
    </div>
    <div style="text-align: center; margin: 24px 0 12px 0;">
      <a href="https://beta.atriafiles.social/confessions" style="background-color: #E5202F; color: #FFFFFF; font-weight: bold; text-decoration: none; padding: 12px 24px; border-radius: 10px; font-size: 13px; display: inline-block;">
        View Discussion Feed
      </a>
    </div>
  `;

  const htmlContent = buildEnclaveEmailHtml({
    eyebrow: 'CAMPUS SPOTLIGHT',
    title: '🔥 Your Confession is Trending',
    bodyHtml,
  });

  return await sendWithRetry({
    from: env.SMTP_FROM,
    to: toEmail,
    replyTo: env.SMTP_REPLY_TO,
    subject: `[AtriaFiles] 🔥 Your confession is trending on campus!`,
    text: textContent,
    html: htmlContent,
  });
}

/**
 * 7. Collab Request Received Email
 */
export async function sendCollabRequestEmail(
  toEmail: string,
  projectTitle: string,
  applicantHandle: string,
  roleName: string,
): Promise<{ ok: boolean; error?: string }> {
  const textContent = [
    `New Squad Application for "${projectTitle}"`,
    '',
    `@${applicantHandle} applied for role: ${roleName}`,
    '',
    'Review your squad requests: https://beta.atriafiles.social/collab',
    '',
    '-- AtriaFiles',
  ].join('\n');

  const bodyHtml = `
    <p class="desc">
      <strong>@${applicantHandle}</strong> has applied to join your project squad for <strong>${projectTitle}</strong> (Role: <em>${roleName}</em>).
    </p>
    <div style="text-align: center; margin: 24px 0 12px 0;">
      <a href="https://beta.atriafiles.social/collab" style="background-color: #E5202F; color: #FFFFFF; font-weight: bold; text-decoration: none; padding: 12px 24px; border-radius: 10px; font-size: 13px; display: inline-block;">
        Review Squad Application
      </a>
    </div>
  `;

  const htmlContent = buildEnclaveEmailHtml({
    eyebrow: 'SQUAD COLLAB',
    title: `New Application for ${projectTitle}`,
    bodyHtml,
  });

  return await sendWithRetry({
    from: env.SMTP_FROM,
    to: toEmail,
    replyTo: env.SMTP_REPLY_TO,
    subject: `[AtriaFiles] New application for "${projectTitle}" from @${applicantHandle}`,
    text: textContent,
    html: htmlContent,
  });
}

/**
 * 8. Collab Request Accepted Email
 */
export async function sendCollabAcceptedEmail(
  toEmail: string,
  projectTitle: string,
  roleName: string,
): Promise<{ ok: boolean; error?: string }> {
  const textContent = [
    `You're in! Application Accepted for "${projectTitle}"`,
    '',
    `Your request to join "${projectTitle}" as ${roleName} has been accepted!`,
    'Your squad workspace and voice channel are now unlocked.',
    '',
    'Open your squad workspace: https://beta.atriafiles.social/collab',
    '',
    '-- AtriaFiles',
  ].join('\n');

  const bodyHtml = `
    <p class="desc">
      Congratulations! Your application to join <strong>${projectTitle}</strong> (Role: <em>${roleName}</em>) was accepted.
    </p>
    <p class="desc" style="font-size: 13px;">
      Your squad chat workspace and private voice room are now ready for collaboration.
    </p>
    <div style="text-align: center; margin: 24px 0 12px 0;">
      <a href="https://beta.atriafiles.social/collab" style="background-color: #E5202F; color: #FFFFFF; font-weight: bold; text-decoration: none; padding: 12px 24px; border-radius: 10px; font-size: 13px; display: inline-block;">
        Open Squad Workspace
      </a>
    </div>
  `;

  const htmlContent = buildEnclaveEmailHtml({
    eyebrow: 'SQUAD ACCEPTED',
    title: `You Joined ${projectTitle}!`,
    bodyHtml,
  });

  return await sendWithRetry({
    from: env.SMTP_FROM,
    to: toEmail,
    replyTo: env.SMTP_REPLY_TO,
    subject: `[AtriaFiles] You were accepted into "${projectTitle}"!`,
    text: textContent,
    html: htmlContent,
  });
}

/**
 * 9. First-Year Student Verification Welcome Email
 */
export async function sendFirstYearWelcomeEmail(
  toEmail: string,
  branch: string,
): Promise<{ ok: boolean; error?: string }> {
  const textContent = [
    'Welcome to AtriaFiles_ go crazy!',
    '',
    `Your first-year student verification for ${branch} has been approved by campus admins.`,
    'Your email address is now whitelisted for instant single-use OTP login.',
    '',
    'Log in to your student enclave: https://beta.atriafiles.social/login',
    '',
    '-- AtriaFiles',
    'Independent student project. Not affiliated with any institution.',
  ].join('\n');

  const bodyHtml = `
    <p class="desc">
      Your first-year admission verification for <strong>${branch}</strong> was approved!
    </p>
    <div class="code-box" style="text-align: center; padding: 20px; font-weight: bold; color: #FFFFFF; font-size: 16px; border-color: rgba(48, 209, 88, 0.4);">
      Welcome to AtriaFiles_ go crazy! 🚀
    </div>
    <p class="desc" style="font-size: 13px;">
      Your personal email is now unlocked. Use it to sign in anytime and receive your anonymous pseudonym handle.
    </p>
    <div style="text-align: center; margin: 24px 0 12px 0;">
      <a href="https://beta.atriafiles.social/login" style="background-color: #E5202F; color: #FFFFFF; font-weight: bold; text-decoration: none; padding: 12px 28px; border-radius: 10px; font-size: 14px; display: inline-block; box-shadow: 0 0 16px rgba(229, 32, 47, 0.5);">
        Enter AtriaFiles →
      </a>
    </div>
  `;

  const htmlContent = buildEnclaveEmailHtml({
    eyebrow: 'CLEARANCE GRANTED',
    title: 'Welcome to AtriaFiles_',
    bodyHtml,
  });

  return await sendWithRetry({
    from: env.SMTP_FROM,
    to: toEmail,
    replyTo: env.SMTP_REPLY_TO,
    subject: `Welcome to AtriaFiles_ go crazy!`,
    text: textContent,
    html: htmlContent,
  });
}
