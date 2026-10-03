import { createServer } from 'node:http';
import { getRequestListener } from '@hono/node-server';
import { createApp } from './app.js';
import { env } from './config.js';
import { setupWebSocketServer } from './ws/server.js';
import { verifyMailerTransport } from './lib/mailer.js';
import { ensureDefaultRooms } from './lib/default-rooms.js';

const app = createApp();

// Verify default rooms exist on startup
ensureDefaultRooms().catch((err) => {
  console.error('[api] Failed to ensure default rooms:', err);
  if (env.NODE_ENV === 'production') {
    process.exit(1);
  }
});

// Verify SMTP transport on startup
verifyMailerTransport().catch((err) => {
  console.error('[api] Mailer transport check error:', err);
});

// Create raw Node.js HTTP server with Hono request listener
const requestListener = getRequestListener(app.fetch);
const server = createServer(requestListener);

// Wire WebSocket server
setupWebSocketServer(server);

server.listen(env.PORT, () => {
  console.log(
    `[api] AtriaFiles API listening on port ${env.PORT} (env: ${env.NODE_ENV})`,
  );
  console.log(`[api] CORS allowed origin: ${env.WEB_ORIGIN}`);
  console.log(`[api] WebSocket server ready on /ws`);
});

// Graceful shutdown on SIGTERM / SIGINT so open connections close cleanly.
function handleShutdown(signal: string) {
  console.log(`[api] Received ${signal} — shutting down gracefully...`);
  server.close(() => {
    console.log('[api] Server closed.');
    process.exit(0);
  });
}

process.on('SIGTERM', () => handleShutdown('SIGTERM'));
process.on('SIGINT', () => handleShutdown('SIGINT'));