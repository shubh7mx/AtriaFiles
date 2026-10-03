import nodemailer, { type Transporter } from 'nodemailer';
import { env } from '../config.js';

let transporterInstance: Transporter | null = null;

export function getMailer(): Transporter {
  if (!transporterInstance) {
    const isGmail = env.SMTP_HOST.includes('gmail.com');
    transporterInstance = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      auth:
        env.SMTP_USER && env.SMTP_PASS
          ? {
              user: env.SMTP_USER,
              pass: env.SMTP_PASS,
            }
          : undefined,
      tls: {
        rejectUnauthorized: isGmail ? true : false,
      },
    });
  }
  return transporterInstance;
}

/**
 * Builds an authentic dark-themed HTML email template matching the AtriaFiles Enclave aesthetic:
 * - Pure dark background (#07070A) & card container (#121218)
 * - Crimson Red accent (#E5202F) & mono typography
 * - Clean prominent 6-digit verification code block
 * - Security disclaimers & non-institutional notice
 * - Zero tracking pixels or scripts
 */
function buildOtpEmailHtml(code: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Your AtriaFiles Access Code</title>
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
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.1em;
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
      margin: 0 0 24px 0;
    }
    .code-box {
      background-color: rgba(0, 0, 0, 0.6);
      border: 1px solid rgba(229, 32, 47, 0.35);
      border-radius: 12px;
      padding: 20px;
      text-align: center;
      margin: 24px 0;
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
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 11px;
      color: #8E8E9A;
      margin-top: 8px;
    }
    .footer-text {
      font-size: 11px;
      line-height: 1.5;
      color: #63636E;
      margin-top: 24px;
      border-top: 1px solid rgba(255, 255, 255, 0.08);
      padding-top: 16px;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    }
  </style>
</head>
<body>
  <div class="wrapper">
    <div class="container">
      <div class="brand-eyebrow">ENCLAVE AUTHENTICATION</div>
      <h1 class="title">Your Access Code</h1>
      <p class="desc">
        Use this single-use code to authenticate into AtriaFiles. Your sequential roll number and raw email are permanently scrubbed in memory.
      </p>

      <div class="code-box">
        <div class="otp-code">${code}</div>
        <div class="expiry">EXPIRES IN 10 MINUTES &bull; ONE-TIME USE ONLY</div>
      </div>

      <p class="desc" style="font-size: 12px; margin-bottom: 0;">
        If you did not request this login code, you can safely ignore this email. No action is required.
      </p>

      <div class="footer-text">
        Independent student project. Not affiliated with Atria Institute of Technology, Atria University or any other institution.
      </div>
    </div>
  </div>
</body>
</html>`;
}

/**
 * Sends a branded, dark-themed verification email with a plain-text fallback.
 */
export async function sendOtpEmail(toEmail: string, code: string): Promise<void> {
  const mailer = getMailer();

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

  const htmlContent = buildOtpEmailHtml(code);

  try {
    await mailer.sendMail({
      from: env.SMTP_FROM,
      to: toEmail,
      subject: `AtriaFiles Verification Code: ${code}`,
      text: textContent,
      html: htmlContent,
    });
  } catch (err) {
    console.warn(`[mailer] SMTP dispatch to ${toEmail} encountered error, logging to console:`, err);
    if (env.NODE_ENV === 'production') {
      throw err;
    }
    console.log(`\n========================================\n[LOCAL DEV OTP CODE] ${toEmail} -> ${code}\n========================================\n`);
  }
}
