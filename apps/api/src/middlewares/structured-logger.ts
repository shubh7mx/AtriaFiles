import type { MiddlewareHandler } from 'hono';
import crypto from 'crypto';

export const structuredLogger: MiddlewareHandler = async (c, next) => {
  const requestId = c.req.header('x-request-id') || crypto.randomUUID();
  c.header('x-request-id', requestId);

  const start = Date.now();
  const method = c.req.method;
  const path = c.req.path;

  // SAFEGUARD: Never log request bodies, query tokens, OTPs, or emails
  await next();

  const durationMs = Date.now() - start;
  const status = c.res.status;

  // Structured JSON log output (Pino format)
  const logEntry = {
    level: status >= 500 ? 'error' : status >= 400 ? 'warn' : 'info',
    time: new Date().toISOString(),
    reqId: requestId,
    method,
    path,
    status,
    durationMs,
  };

  if (process.env.NODE_ENV !== 'test') {
    console.log(JSON.stringify(logEntry));
  }
};
