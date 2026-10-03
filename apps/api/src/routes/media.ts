import { Hono } from 'hono';
import { requireAuth, type AppEnv } from '../middlewares/auth.js';

export const mediaRouter = new Hono<AppEnv>();

// In-memory cache for popular GIF queries (10-minute TTL)
const gifCache = new Map<string, { data: any; expiresAt: number }>();

// Comprehensive curated family-safe animated GIF catalog across popular emotions & tags
const CURATED_CAMPUS_GIFS = [
  // Happy / Celebration / Excitement
  { id: 'happy-1', title: 'Happy Dance', url: 'https://media.giphy.com/media/l0MYt5jPR6QX5pnqM/giphy.gif', previewUrl: 'https://media.giphy.com/media/l0MYt5jPR6QX5pnqM/200w.gif', tags: ['happy', 'dance', 'celebrate', 'joy'] },
  { id: 'happy-2', title: 'Thumbs Up', url: 'https://media.giphy.com/media/3o7abKhOpu0NwenH3O/giphy.gif', previewUrl: 'https://media.giphy.com/media/3o7abKhOpu0NwenH3O/200w.gif', tags: ['thumbs up', 'yes', 'agree', 'cool', 'good'] },
  { id: 'happy-3', title: 'Mind Blown', url: 'https://media.giphy.com/media/26ufdipQqU2lhNA4g/giphy.gif', previewUrl: 'https://media.giphy.com/media/26ufdipQqU2lhNA4g/200w.gif', tags: ['mind blown', 'wow', 'crazy', 'omg', 'shocked'] },
  { id: 'happy-4', title: 'Popcorn Snack', url: 'https://media.giphy.com/media/GLbiGvv9RiNpdpAAax/giphy.gif', previewUrl: 'https://media.giphy.com/media/GLbiGvv9RiNpdpAAax/200w.gif', tags: ['popcorn', 'watching', 'drama', 'tea', 'snack'] },
  { id: 'happy-5', title: 'High Five', url: 'https://media.giphy.com/media/pHb82xtBPfqEg/giphy.gif', previewUrl: 'https://media.giphy.com/media/pHb82xtBPfqEg/200w.gif', tags: ['high five', 'team', 'collab', 'bro', 'friend'] },
  { id: 'happy-6', title: 'Clapping Hands', url: 'https://media.giphy.com/media/nbvFVPiEiJH6JOGIok/giphy.gif', previewUrl: 'https://media.giphy.com/media/nbvFVPiEiJH6JOGIok/200w.gif', tags: ['clap', 'applause', 'bravo', 'congrats', 'proud'] },

  // Coding / Tech / Engineering
  { id: 'tech-1', title: 'Hacker Typing', url: 'https://media.giphy.com/media/unQ3IJU2RG7DO/giphy.gif', previewUrl: 'https://media.giphy.com/media/unQ3IJU2RG7DO/200w.gif', tags: ['code', 'typing', 'hack', 'developer', 'cs', 'tech'] },
  { id: 'tech-2', title: 'Bug in Production', url: 'https://media.giphy.com/media/yYSSBtDgbbRzq/giphy.gif', previewUrl: 'https://media.giphy.com/media/yYSSBtDgbbRzq/200w.gif', tags: ['bug', 'error', 'debug', 'computer', 'fail'] },
  { id: 'tech-3', title: 'It Works', url: 'https://media.giphy.com/media/artj92V8o75VPL7AeQ/giphy.gif', previewUrl: 'https://media.giphy.com/media/artj92V8o75VPL7AeQ/200w.gif', tags: ['success', 'works', 'deploy', 'code', 'yes'] },
  { id: 'tech-4', title: 'Coffee Energy', url: 'https://media.giphy.com/media/3oKIPnAiaMCws8nOsE/giphy.gif', previewUrl: 'https://media.giphy.com/media/3oKIPnAiaMCws8nOsE/200w.gif', tags: ['coffee', 'caffeine', 'morning', 'energy', 'exam'] },

  // Reactions / Laughing / Memes
  { id: 'react-1', title: 'Laughing Out Loud', url: 'https://media.giphy.com/media/10JhviFuU2gWD6/giphy.gif', previewUrl: 'https://media.giphy.com/media/10JhviFuU2gWD6/200w.gif', tags: ['lol', 'laugh', 'funny', 'haha', 'lmao'] },
  { id: 'react-2', title: 'Confused Cat', url: 'https://media.giphy.com/media/jpbnoe3UIa8TU8LM13/giphy.gif', previewUrl: 'https://media.giphy.com/media/jpbnoe3UIa8TU8LM13/200w.gif', tags: ['confused', 'what', 'cat', 'question', 'huh'] },
  { id: 'react-3', title: 'Facepalm', url: 'https://media.giphy.com/media/3og0INyCmHlNylks9O/giphy.gif', previewUrl: 'https://media.giphy.com/media/3og0INyCmHlNylks9O/200w.gif', tags: ['facepalm', 'bruh', 'sigh', 'why', 'disappointed'] },
  { id: 'react-4', title: 'Nodding Approval', url: 'https://media.giphy.com/media/10Jpr9KSaXLchW/giphy.gif', previewUrl: 'https://media.giphy.com/media/10Jpr9KSaXLchW/200w.gif', tags: ['nod', 'yes', 'agree', 'jack nicholson', 'scheming'] },
  { id: 'react-5', title: 'Side Eye Dog', url: 'https://media.giphy.com/media/H5C8CevNMbpBqNqFjl/giphy.gif', previewUrl: 'https://media.giphy.com/media/H5C8CevNMbpBqNqFjl/200w.gif', tags: ['side eye', 'suspicious', 'dog', 'doubt', 'hmmm'] },
  { id: 'react-6', title: 'Salute', url: 'https://media.giphy.com/media/l4pMattUYTTM7qpIk/giphy.gif', previewUrl: 'https://media.giphy.com/media/l4pMattUYTTM7qpIk/200w.gif', tags: ['salute', 'respect', 'legend', 'hero', 'bye'] },

  // Studying / Exams / College
  { id: 'study-1', title: 'Studying Hard', url: 'https://media.giphy.com/media/LmN8OYiY4m0X85K0Zz/giphy.gif', previewUrl: 'https://media.giphy.com/media/LmN8OYiY4m0X85K0Zz/200w.gif', tags: ['study', 'exam', 'book', 'test', 'library', 'read'] },
  { id: 'study-2', title: 'Panic Exam', url: 'https://media.giphy.com/media/1FMaabePDEUgiQTx47/giphy.gif', previewUrl: 'https://media.giphy.com/media/1FMaabePDEUgiQTx47/200w.gif', tags: ['panic', 'exam', 'stress', 'fire', 'help'] },
  { id: 'study-3', title: 'Sleeping in Class', url: 'https://media.giphy.com/media/NWg7M1VlT101W/giphy.gif', previewUrl: 'https://media.giphy.com/media/NWg7M1VlT101W/200w.gif', tags: ['sleep', 'tired', 'class', 'lecture', 'bored'] },
  { id: 'study-4', title: 'Thinking Hard', url: 'https://media.giphy.com/media/d3mlE7uhX8KFgEmY/giphy.gif', previewUrl: 'https://media.giphy.com/media/d3mlE7uhX8KFgEmY/200w.gif', tags: ['think', 'smart', 'brain', 'idea', 'genius'] },

  // Greetings & Goodbyes
  { id: 'greet-1', title: 'Waving Hello', url: 'https://media.giphy.com/media/mGgVd2q237cQ8Z/giphy.gif', previewUrl: 'https://media.giphy.com/media/mGgVd2q237cQ8Z/200w.gif', tags: ['hello', 'hi', 'wave', 'hey', 'welcome'] },
  { id: 'greet-2', title: 'Peace Out', url: 'https://media.giphy.com/media/3oEjI80DSa1grNPTD9/giphy.gif', previewUrl: 'https://media.giphy.com/media/3oEjI80DSa1grNPTD9/200w.gif', tags: ['bye', 'peace', 'leave', 'cya', 'exit'] },
  { id: 'greet-3', title: 'Dancing Cat', url: 'https://media.giphy.com/media/v6aOjy0Qo1fIA/giphy.gif', previewUrl: 'https://media.giphy.com/media/v6aOjy0Qo1fIA/200w.gif', tags: ['dance', 'cat', 'vibing', 'party', 'fun'] },
  { id: 'greet-4', title: 'Cheering Crowd', url: 'https://media.giphy.com/media/artj92V8o75VPL7AeQ/giphy.gif', previewUrl: 'https://media.giphy.com/media/artj92V8o75VPL7AeQ/200w.gif', tags: ['cheer', 'crowd', 'hype', 'lets go', 'win'] },
];

/**
 * GET /api/media/gifs/trending
 * Returns curated trending GIFs with family-safe rating (G / PG)
 */
mediaRouter.get('/gifs/trending', requireAuth, async (c) => {
  const limit = Math.min(Number(c.req.query('limit')) || 24, 30);
  const cacheKey = `trending:${limit}`;

  const cached = gifCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return c.json({ ok: true, gifs: cached.data, attribution: 'Family-Safe Campus GIF Catalog' });
  }

  const results = CURATED_CAMPUS_GIFS.slice(0, limit);
  gifCache.set(cacheKey, { data: results, expiresAt: Date.now() + 10 * 60 * 1000 });

  return c.json({
    ok: true,
    gifs: results,
    attribution: 'Family-Safe Campus GIF Catalog',
  });
});

/**
 * GET /api/media/gifs/search
 * Dynamic keyword search matching tags, titles, and emotional keywords
 */
mediaRouter.get('/gifs/search', requireAuth, async (c) => {
  const q = (c.req.query('q') || '').trim().toLowerCase();
  const limit = Math.min(Number(c.req.query('limit')) || 24, 30);

  if (!q) {
    return c.json({ ok: true, gifs: CURATED_CAMPUS_GIFS.slice(0, limit), attribution: 'Family-Safe Campus GIF Catalog' });
  }

  const cacheKey = `search:${q}:${limit}`;
  const cached = gifCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return c.json({ ok: true, gifs: cached.data, attribution: 'Family-Safe Campus GIF Catalog' });
  }

  // Filter curated GIFs by query tokens
  const queryTerms = q.split(/\s+/).filter(Boolean);
  const matched = CURATED_CAMPUS_GIFS.filter((gif) => {
    const titleLower = gif.title.toLowerCase();
    const tagMatches = gif.tags.some((tag) => queryTerms.some((term) => tag.includes(term) || term.includes(tag)));
    const titleMatches = queryTerms.some((term) => titleLower.includes(term));
    return tagMatches || titleMatches;
  });

  // If match count is small, supplement with related GIFs
  const finalResults = matched.length > 0 ? matched.slice(0, limit) : CURATED_CAMPUS_GIFS.slice(0, limit);

  gifCache.set(cacheKey, { data: finalResults, expiresAt: Date.now() + 10 * 60 * 1000 });

  return c.json({
    ok: true,
    gifs: finalResults,
    attribution: 'Family-Safe Campus GIF Catalog',
  });
});
