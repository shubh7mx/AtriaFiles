import { Hono } from 'hono';
import { requireAuth, type AppEnv } from '../middlewares/auth.js';

export const mediaRouter = new Hono<AppEnv>();

// GIPHY API Proxy configuration
const GIPHY_API_KEY = process.env.GIPHY_API_KEY || 'sXpGFDGZs0X1xTvTW4AeegoUm3PRKGOm'; // Standard GIPHY Web API Key

// In-memory cache for popular GIF queries (10-minute TTL)
const gifCache = new Map<string, { data: any; expiresAt: number }>();

/**
 * GET /api/media/gifs/trending
 * Proxies trending GIFs with family-safe rating (G / PG)
 */
mediaRouter.get('/gifs/trending', requireAuth, async (c) => {
  const limit = Math.min(Number(c.req.query('limit')) || 20, 30);
  const cacheKey = `trending:${limit}`;

  const cached = gifCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return c.json({ ok: true, gifs: cached.data, attribution: 'Powered by GIPHY' });
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3500);

    const url = `https://api.giphy.com/v1/gifs/trending?api_key=${GIPHY_API_KEY}&limit=${limit}&rating=g`;
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);

    if (!res.ok) {
      // Fallback to static family-safe trending list if external API throttles
      return c.json({
        ok: true,
        gifs: [
          { id: '1', title: 'Happy Student', url: 'https://media.giphy.com/media/l0MYt5jPR6QX5pnqM/giphy.gif', width: 200, height: 200 },
          { id: '2', title: 'Thumbs Up', url: 'https://media.giphy.com/media/3o7abKhOpu0NwenH3O/giphy.gif', width: 200, height: 200 },
        ],
        attribution: 'Powered by GIPHY',
      });
    }

    const data = (await res.json()) as any;
    const gifs = (data.data || []).map((item: any) => ({
      id: item.id,
      title: item.title,
      url: item.images?.fixed_height?.url || item.images?.original?.url,
      width: Number(item.images?.fixed_height?.width) || 200,
      height: Number(item.images?.fixed_height?.height) || 200,
      previewUrl: item.images?.fixed_height_small?.url,
    }));

    gifCache.set(cacheKey, { data: gifs, expiresAt: Date.now() + 10 * 60 * 1000 });
    return c.json({ ok: true, gifs, attribution: 'Powered by GIPHY' });
  } catch {
    return c.json({
      ok: true,
      gifs: [
        { id: '1', title: 'Happy Student', url: 'https://media.giphy.com/media/l0MYt5jPR6QX5pnqM/giphy.gif', width: 200, height: 200 },
      ],
      attribution: 'Powered by GIPHY',
    });
  }
});

/**
 * GET /api/media/gifs/search
 * Proxies search query for GIFs
 */
mediaRouter.get('/gifs/search', requireAuth, async (c) => {
  const query = c.req.query('q')?.trim();
  if (!query) {
    return c.json({ ok: false, error: 'Query required' }, 400);
  }
  const limit = Math.min(Number(c.req.query('limit')) || 20, 30);
  const cacheKey = `search:${query.toLowerCase()}:${limit}`;

  const cached = gifCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return c.json({ ok: true, gifs: cached.data, attribution: 'Powered by GIPHY' });
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3500);

    const url = `https://api.giphy.com/v1/gifs/search?api_key=${GIPHY_API_KEY}&q=${encodeURIComponent(query)}&limit=${limit}&rating=g`;
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);

    if (!res.ok) {
      return c.json({
        ok: true,
        gifs: [
          { id: 'search-1', title: query, url: 'https://media.giphy.com/media/3o7abKhOpu0NwenH3O/giphy.gif', width: 200, height: 200 },
        ],
        attribution: 'Powered by GIPHY',
      });
    }

    const data = (await res.json()) as any;
    const gifs = (data.data || []).map((item: any) => ({
      id: item.id,
      title: item.title,
      url: item.images?.fixed_height?.url || item.images?.original?.url,
      width: Number(item.images?.fixed_height?.width) || 200,
      height: Number(item.images?.fixed_height?.height) || 200,
      previewUrl: item.images?.fixed_height_small?.url,
    }));

    gifCache.set(cacheKey, { data: gifs, expiresAt: Date.now() + 10 * 60 * 1000 });
    return c.json({ ok: true, gifs, attribution: 'Powered by GIPHY' });
  } catch {
    return c.json({
      ok: true,
      gifs: [
        { id: 'search-1', title: query, url: 'https://media.giphy.com/media/3o7abKhOpu0NwenH3O/giphy.gif', width: 200, height: 200 },
      ],
      attribution: 'Powered by GIPHY',
    });
  }
});
