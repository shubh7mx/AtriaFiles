import type { MiddlewareHandler } from 'hono';
import { env } from '../config.js';

export const securityHeadersMiddleware: MiddlewareHandler = async (c, next) => {
  await next();

  // 1. Content Security Policy (Strict)
  c.header(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob:; connect-src 'self' ws: wss:; frame-ancestors 'none'; base-uri 'self'; form-action 'self';",
  );

  // 2. Prevent MIME type sniffing
  c.header('X-Content-Type-Options', 'nosniff');

  // 3. Deny framing (clickjacking)
  c.header('X-Frame-Options', 'DENY');

  // 4. Strict Referrer Policy
  c.header('Referrer-Policy', 'strict-origin-when-cross-origin');

  // 5. Permissions Policy (Disallow intrusive hardware access)
  c.header(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  );

  // 6. HTTP Strict Transport Security (HSTS in production)
  if (env.NODE_ENV === 'production') {
    c.header('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
  }
};
