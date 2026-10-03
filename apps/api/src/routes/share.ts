import { Hono } from 'hono';
import crypto from 'node:crypto';
import { eq, and, sql } from 'drizzle-orm';
import { db } from '../db/connection.js';
import { confessions, userStats, users } from '../db/schema/tables.js';
import { requireAuth } from '../middlewares/auth.js';
import { shareCardOptionsSchema, userStatCardOptionsSchema, renderAvatarSvg, type AvatarConfig } from '@atrifiles/shared';
import { calculateTier } from '../lib/karma-engine.js';

export const shareRouter = new Hono();

// Simple in-memory LRU cache
export const renderCache = new Map<string, { buffer: Buffer; contentType: string; timestamp: number }>();

export function invalidateUserShareCards(userId: string) {
  for (const key of renderCache.keys()) {
    if (key.startsWith(`stats:${userId}:`)) {
      renderCache.delete(key);
    }
  }
}

function hashAvatarConfig(config: any): string {
  if (!config) return 'default';
  return crypto.createHash('sha256').update(JSON.stringify(config)).digest('hex').substring(0, 8);
}

function generateSvgCard(params: {
  width: number;
  height: number;
  title: string;
  body: string;
  subtitle: string;
  template: string;
  accentColor?: string;
  badge?: string;
  avatarSvg?: string;
}) {
  const { width, height, title, body, subtitle, template, badge, avatarSvg } = params;

  return `
  <svg width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <radialGradient id="gradRed" cx="90%" cy="10%" r="80%">
        <stop offset="0%" stop-color="#E5202F" stop-opacity="0.15" />
        <stop offset="100%" stop-color="#07070A" stop-opacity="1" />
      </radialGradient>
      <linearGradient id="stampBorder" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#E5202F" />
        <stop offset="100%" stop-color="#A3001A" />
      </linearGradient>
    </defs>

    <!-- Canvas Background -->
    <rect width="${width}" height="${height}" fill="#07070A" />
    <rect width="${width}" height="${height}" fill="url(#gradRed)" />

    <!-- Ambient Grid & Borders -->
    <rect x="40" y="40" width="${width - 80}" height="${height - 80}" rx="24" fill="#0D0D14" fill-opacity="0.9" stroke="#ffffff" stroke-opacity="0.1" stroke-width="1.5" />

    <!-- Red Atmosphere Corner Glow -->
    <circle cx="${width - 100}" cy="100" r="160" fill="#E5202F" fill-opacity="0.08" filter="blur(40px)" />

    <!-- Header / Brand -->
    <g transform="translate(80, 100)">
      <text x="0" y="0" font-family="monospace" font-size="28" font-weight="bold" fill="#ECECF1">
        <tspan fill="#E5202F">_</tspan>AtriaFiles
      </text>
      <text x="${width - 160}" y="0" font-family="monospace" font-size="20" fill="#8E8E9A" text-anchor="end">
        ${title}
      </text>
      <line x1="0" y1="24" x2="${width - 160}" y2="24" stroke="#ffffff" stroke-opacity="0.1" stroke-width="1" />
    </g>

    <!-- Top Badge / Stamp -->
    ${
      badge
        ? `
    <g transform="translate(${width - 240}, 150)">
      <rect width="160" height="36" rx="6" fill="#E5202F" fill-opacity="0.1" stroke="#E5202F" stroke-width="1" />
      <text x="80" y="24" font-family="monospace" font-size="16" font-weight="bold" fill="#E5202F" text-anchor="middle">
        [ ${badge} ]
      </text>
    </g>
    `
        : ''
    }

    <!-- Optional ID Avatar for Dossier -->
    ${
      avatarSvg
        ? `
    <g transform="translate(80, 160)">
      ${avatarSvg}
    </g>
    `
        : ''
    }

    <!-- Body Content Area -->
    <foreignObject x="${avatarSvg ? 280 : 80}" y="160" width="${width - (avatarSvg ? 360 : 160)}" height="${height - 300}">
      <div xmlns="http://www.w3.org/1999/xhtml" style="color: #ECECF1; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, monospace; font-size: ${
        body.length > 200 ? '36px' : '48px'
      }; line-height: 1.4; font-weight: 500; word-break: break-word;">
        ${body}
      </div>
    </foreignObject>

    <!-- Footer Guarantee -->
    <g transform="translate(80, ${height - 100})">
      <line x1="0" y1="-20" x2="${width - 160}" y2="-20" stroke="#ffffff" stroke-opacity="0.1" stroke-width="1" />
      <text x="0" y="12" font-family="monospace" font-size="18" fill="#8E8E9A">${subtitle}</text>
      <text x="${width - 160}" y="12" font-family="monospace" font-size="18" fill="#E5202F" text-anchor="end" font-weight="bold">atriafiles.edu</text>
    </g>
  </svg>
  `;
}

/**
 * GET /api/confessions/:id/share.png
 * Server-side generation of shareable confession card
 * Strict privacy guarantee: Contains NO user ID, handle, avatar or exact timestamp.
 */
shareRouter.get('/confessions/:id/share.png', requireAuth, async (c) => {
  const confessionId = c.req.param('id');
  const template = (c.req.query('template') || 'redacted') as 'dossier' | 'redacted' | 'minimal';
  const size = (c.req.query('size') || '4:5') as '4:5' | '1:1' | '9:16';
  const showCounts = c.req.query('counts') !== 'false';

  // 1. Fetch confession record
  const [confession] = await db
    .select()
    .from(confessions)
    .where(eq(confessions.id, confessionId))
    .limit(1);

  if (!confession) {
    return c.json({ ok: false, error: 'Confession not found' }, 404);
  }

  // Safety checks: reject hidden, rejected, pending, self-harm, or non-shareable
  if (
    confession.status !== 'approved' ||
    !confession.isShareable ||
    confession.isSelfHarm
  ) {
    return c.json({ ok: false, error: 'This confession cannot be shared' }, 403);
  }

  const dimensions =
    size === '1:1'
      ? { width: 1080, height: 1080 }
      : size === '9:16'
        ? { width: 1080, height: 1920 }
        : { width: 1080, height: 1350 };

  const cacheKey = `confession:${confession.id}:${template}:${size}:${showCounts ? 'withCounts' : 'plain'}`;
  const cached = renderCache.get(cacheKey);
  if (cached) {
    c.header('Content-Type', cached.contentType);
    c.header('Cache-Control', 'public, max-age=86400');
    return c.body(cached.buffer);
  }

  const seqNumber = confession.id.replace(/-/g, '').substring(0, 6).toUpperCase();
  const cleanBody = confession.body;
  const subtitle = showCounts ? `UPVOTES: ${confession.reactionCount || 0} • COMMENTS: ${confession.commentCount || 0}` : 'ANONYMOUS CAMPUS RECORD';

  const svg = generateSvgCard({
    width: dimensions.width,
    height: dimensions.height,
    title: `CONFESSION #${seqNumber}`,
    body: cleanBody,
    subtitle,
    template,
    badge: 'UNVERIFIED',
  });

  const buffer = Buffer.from(svg);
  renderCache.set(cacheKey, { buffer, contentType: 'image/svg+xml', timestamp: Date.now() });

  c.header('Content-Type', 'image/svg+xml');
  c.header('Cache-Control', 'public, max-age=86400');
  return c.body(buffer);
});

/**
 * GET /api/me/stat-card.png
 * Server-side generation of user stat card
 * Owner only. Confessions are NEVER included.
 */
shareRouter.get('/me/stat-card.png', requireAuth, async (c) => {
  const user = c.get('user')!;
  const template = (c.req.query('template') || 'dossier') as 'dossier' | 'redacted' | 'minimal';
  const size = (c.req.query('size') || '4:5') as '4:5' | '1:1' | '9:16';

  const [stats] = await db
    .select()
    .from(userStats)
    .where(eq(userStats.userId, user.id))
    .limit(1);

  const currentKarma = stats?.karma || 0;
  const tierInfo = calculateTier(currentKarma);
  const avatarHash = hashAvatarConfig(user.avatarConfig);

  const dimensions =
    size === '1:1'
      ? { width: 1080, height: 1080 }
      : size === '9:16'
        ? { width: 1080, height: 1920 }
        : { width: 1080, height: 1350 };

  // Cache key explicitly includes avatarConfig hash and handle
  const cacheKey = `stats:${user.id}:${user.handle}:${avatarHash}:${template}:${size}:${currentKarma}`;
  const cached = renderCache.get(cacheKey);
  if (cached) {
    c.header('Content-Type', cached.contentType);
    c.header('Cache-Control', 'private, max-age=3600');
    return c.body(cached.buffer);
  }

  // Draw user's avatar SVG for Dossier (ID photo style)
  const avatarSvg = template === 'dossier' ? renderAvatarSvg(user.avatarConfig as AvatarConfig, 160) : undefined;

  const statText = `
    <div style="display: flex; flex-direction: column; gap: 24px;">
      <div style="font-size: 56px; font-weight: bold; color: #FFFFFF;">@${user.handle}</div>
      <div style="font-size: 32px; color: #E5202F; font-family: monospace;">CLEARANCE: ${tierInfo.tierName.toUpperCase()}</div>
      <div style="display: flex; gap: 32px; font-size: 28px; color: #ECECF1; font-family: monospace; margin-top: 16px;">
        <div>KARMA: <span style="color: #FF3B47;">${currentKarma}</span></div>
        <div>DAYS ACTIVE: <span style="color: #FFFFFF;">${stats?.daysActive || 1}</span></div>
        <div>STREAK: <span style="color: #FFD60A;">${stats?.currentStreak || 1}d</span></div>
      </div>
    </div>
  `;

  const svg = generateSvgCard({
    width: dimensions.width,
    height: dimensions.height,
    title: `OPERATIVE IDENTITY DOSSIER`,
    body: statText,
    subtitle: `Verified AtriaFiles Campus Operative`,
    template,
    badge: tierInfo.tierName.toUpperCase(),
    avatarSvg,
  });

  const buffer = Buffer.from(svg);
  renderCache.set(cacheKey, { buffer, contentType: 'image/svg+xml', timestamp: Date.now() });

  c.header('Content-Type', 'image/svg+xml');
  c.header('Cache-Control', 'private, max-age=3600');
  return c.body(buffer);
});
