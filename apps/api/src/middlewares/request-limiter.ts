import type { MiddlewareHandler } from 'hono';

export function requestSizeLimiter(maxSizeBytes = 100 * 1024): MiddlewareHandler {
  return async (c, next) => {
    const contentLength = c.req.header('content-length');
    if (contentLength && Number.parseInt(contentLength, 10) > maxSizeBytes) {
      return c.json(
        {
          ok: false,
          error: `Payload too large. Maximum allowed size is ${Math.round(maxSizeBytes / 1024)}KB.`,
        },
        413,
      );
    }
    return next();
  };
}
