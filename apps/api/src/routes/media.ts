import { Hono } from 'hono';
import { requireAuth, type AppEnv } from '../middlewares/auth.js';

export const mediaRouter = new Hono<AppEnv>();

// GIPHY API Key from environment (or default free key when configured)
const GIPHY_API_KEY = process.env.GIPHY_API_KEY || '';

// In-memory cache for popular GIF queries (10-minute TTL)
const gifCache = new Map<string, { data: any; expiresAt: number }>();

// Large, diverse family-safe campus GIF directory (over 50+ animated GIFs covering all common themes)
const EXPANDED_CAMPUS_GIFS = [
  // 1. Happy / Celebration / Excitement / Dancing
  { id: 'happy-1', title: 'Happy Dance', url: 'https://media.giphy.com/media/l0MYt5jPR6QX5pnqM/giphy.gif', previewUrl: 'https://media.giphy.com/media/l0MYt5jPR6QX5pnqM/200w.gif', tags: ['happy', 'dance', 'celebrate', 'joy', 'excited', 'party'] },
  { id: 'happy-2', title: 'Thumbs Up', url: 'https://media.giphy.com/media/3o7abKhOpu0NwenH3O/giphy.gif', previewUrl: 'https://media.giphy.com/media/3o7abKhOpu0NwenH3O/200w.gif', tags: ['thumbs up', 'yes', 'agree', 'cool', 'good', 'approved'] },
  { id: 'happy-3', title: 'Mind Blown', url: 'https://media.giphy.com/media/26ufdipQqU2lhNA4g/giphy.gif', previewUrl: 'https://media.giphy.com/media/26ufdipQqU2lhNA4g/200w.gif', tags: ['mind blown', 'wow', 'crazy', 'omg', 'shocked', 'explosion'] },
  { id: 'happy-4', title: 'Popcorn Snack', url: 'https://media.giphy.com/media/GLbiGvv9RiNpdpAAax/giphy.gif', previewUrl: 'https://media.giphy.com/media/GLbiGvv9RiNpdpAAax/200w.gif', tags: ['popcorn', 'watching', 'drama', 'tea', 'snack', 'eating'] },
  { id: 'happy-5', title: 'High Five', url: 'https://media.giphy.com/media/pHb82xtBPfqEg/giphy.gif', previewUrl: 'https://media.giphy.com/media/pHb82xtBPfqEg/200w.gif', tags: ['high five', 'team', 'collab', 'bro', 'friend', 'together'] },
  { id: 'happy-6', title: 'Clapping Hands', url: 'https://media.giphy.com/media/nbvFVPiEiJH6JOGIok/giphy.gif', previewUrl: 'https://media.giphy.com/media/nbvFVPiEiJH6JOGIok/200w.gif', tags: ['clap', 'applause', 'bravo', 'congrats', 'proud', 'cheer'] },
  { id: 'happy-7', title: 'Confetti Party', url: 'https://media.giphy.com/media/g9582DNuQppxC/giphy.gif', previewUrl: 'https://media.giphy.com/media/g9582DNuQppxC/200w.gif', tags: ['cheers', 'toast', 'celebrate', 'leonardo', 'party', 'win'] },
  { id: 'happy-8', title: 'Carlton Dance', url: 'https://media.giphy.com/media/pa37AAGzKXoek/giphy.gif', previewUrl: 'https://media.giphy.com/media/pa37AAGzKXoek/200w.gif', tags: ['dance', 'carlton', 'fresh prince', 'groove', 'happy', 'fun'] },

  // 2. Tech / Coding / Engineering / Bugs
  { id: 'tech-1', title: 'Hacker Fast Typing', url: 'https://media.giphy.com/media/unQ3IJU2RG7DO/giphy.gif', previewUrl: 'https://media.giphy.com/media/unQ3IJU2RG7DO/200w.gif', tags: ['code', 'typing', 'hack', 'developer', 'cs', 'tech', 'programming'] },
  { id: 'tech-2', title: 'Bug in Production', url: 'https://media.giphy.com/media/yYSSBtDgbbRzq/giphy.gif', previewUrl: 'https://media.giphy.com/media/yYSSBtDgbbRzq/200w.gif', tags: ['bug', 'error', 'debug', 'computer', 'fail', 'broken', 'issue'] },
  { id: 'tech-3', title: 'Deploy Success', url: 'https://media.giphy.com/media/artj92V8o75VPL7AeQ/giphy.gif', previewUrl: 'https://media.giphy.com/media/artj92V8o75VPL7AeQ/200w.gif', tags: ['success', 'works', 'deploy', 'code', 'yes', 'ship', 'launch'] },
  { id: 'tech-4', title: 'Coffee Fuel', url: 'https://media.giphy.com/media/3oKIPnAiaMCws8nOsE/giphy.gif', previewUrl: 'https://media.giphy.com/media/3oKIPnAiaMCws8nOsE/200w.gif', tags: ['coffee', 'caffeine', 'morning', 'energy', 'exam', 'drink'] },
  { id: 'tech-5', title: 'Matrix Code', url: 'https://media.giphy.com/media/A06UFEx8jxEwU/giphy.gif', previewUrl: 'https://media.giphy.com/media/A06UFEx8jxEwU/200w.gif', tags: ['matrix', 'cyber', 'code', 'green', 'hacker', 'tech'] },
  { id: 'tech-6', title: 'Server On Fire', url: 'https://media.giphy.com/media/QMHoU66sBXCAUecIw3/giphy.gif', previewUrl: 'https://media.giphy.com/media/QMHoU66sBXCAUecIw3/200w.gif', tags: ['this is fine', 'fire', 'dog', 'panic', 'server', 'down', 'chaos'] },

  // 3. Reactions / Memes / Laughing / Shock
  { id: 'react-1', title: 'Laughing Out Loud', url: 'https://media.giphy.com/media/10JhviFuU2gWD6/giphy.gif', previewUrl: 'https://media.giphy.com/media/10JhviFuU2gWD6/200w.gif', tags: ['lol', 'laugh', 'funny', 'haha', 'lmao', 'giggle', 'dead'] },
  { id: 'react-2', title: 'Confused Cat', url: 'https://media.giphy.com/media/jpbnoe3UIa8TU8LM13/giphy.gif', previewUrl: 'https://media.giphy.com/media/jpbnoe3UIa8TU8LM13/200w.gif', tags: ['confused', 'what', 'cat', 'question', 'huh', 'idk'] },
  { id: 'react-3', title: 'Facepalm', url: 'https://media.giphy.com/media/3og0INyCmHlNylks9O/giphy.gif', previewUrl: 'https://media.giphy.com/media/3og0INyCmHlNylks9O/200w.gif', tags: ['facepalm', 'bruh', 'sigh', 'why', 'disappointed', 'face'] },
  { id: 'react-4', title: 'Nodding Scheming', url: 'https://media.giphy.com/media/10Jpr9KSaXLchW/giphy.gif', previewUrl: 'https://media.giphy.com/media/10Jpr9KSaXLchW/200w.gif', tags: ['nod', 'yes', 'agree', 'jack nicholson', 'scheming', 'evil'] },
  { id: 'react-5', title: 'Side Eye Suspicious', url: 'https://media.giphy.com/media/H5C8CevNMbpBqNqFjl/giphy.gif', previewUrl: 'https://media.giphy.com/media/H5C8CevNMbpBqNqFjl/200w.gif', tags: ['side eye', 'suspicious', 'dog', 'doubt', 'hmmm', 'shady'] },
  { id: 'react-6', title: 'Respect Salute', url: 'https://media.giphy.com/media/l4pMattUYTTM7qpIk/giphy.gif', previewUrl: 'https://media.giphy.com/media/l4pMattUYTTM7qpIk/200w.gif', tags: ['salute', 'respect', 'legend', 'hero', 'bye', 'honor'] },
  { id: 'react-7', title: 'Shrug IDK', url: 'https://media.giphy.com/media/eLvhchyvNUPuU/giphy.gif', previewUrl: 'https://media.giphy.com/media/eLvhchyvNUPuU/200w.gif', tags: ['shrug', 'idk', 'dunno', 'who knows', 'whatever'] },
  { id: 'react-8', title: 'Shocked Pikachu', url: 'https://media.giphy.com/media/6nWhy3NdSTmBQEDzdT/giphy.gif', previewUrl: 'https://media.giphy.com/media/6nWhy3NdSTmBQEDzdT/200w.gif', tags: ['pikachu', 'pokemon', 'shocked', 'surprised', 'gasp'] },

  // 4. College / Exams / Study / Class
  { id: 'study-1', title: 'Studying Hard', url: 'https://media.giphy.com/media/LmN8OYiY4m0X85K0Zz/giphy.gif', previewUrl: 'https://media.giphy.com/media/LmN8OYiY4m0X85K0Zz/200w.gif', tags: ['study', 'exam', 'book', 'test', 'library', 'read', 'math'] },
  { id: 'study-2', title: 'Exam Panic', url: 'https://media.giphy.com/media/1FMaabePDEUgiQTx47/giphy.gif', previewUrl: 'https://media.giphy.com/media/1FMaabePDEUgiQTx47/200w.gif', tags: ['panic', 'exam', 'stress', 'fire', 'help', 'finals'] },
  { id: 'study-3', title: 'Sleeping in Lecture', url: 'https://media.giphy.com/media/NWg7M1VlT101W/giphy.gif', previewUrl: 'https://media.giphy.com/media/NWg7M1VlT101W/200w.gif', tags: ['sleep', 'tired', 'class', 'lecture', 'bored', 'nap'] },
  { id: 'study-4', title: 'Big Brain', url: 'https://media.giphy.com/media/d3mlE7uhX8KFgEmY/giphy.gif', previewUrl: 'https://media.giphy.com/media/d3mlE7uhX8KFgEmY/200w.gif', tags: ['think', 'smart', 'brain', 'idea', 'genius', 'calculate'] },
  { id: 'study-5', title: 'Passing Grade', url: 'https://media.giphy.com/media/xT5LMHxhOfscxPfIfm/giphy.gif', previewUrl: 'https://media.giphy.com/media/xT5LMHxhOfscxPfIfm/200w.gif', tags: ['pass', 'grade', 'a+', 'win', 'score', 'congrats'] },

  // 5. Cats / Animals / Cute
  { id: 'animal-1', title: 'Vibing Cat', url: 'https://media.giphy.com/media/GeimqsH0TLDt4tScGw/giphy.gif', previewUrl: 'https://media.giphy.com/media/GeimqsH0TLDt4tScGw/200w.gif', tags: ['cat', 'vibe', 'music', 'bop', 'head nod', 'dance'] },
  { id: 'animal-2', title: 'Typing Cat', url: 'https://media.giphy.com/media/JIX9t2j0ZTN9S/giphy.gif', previewUrl: 'https://media.giphy.com/media/JIX9t2j0ZTN9S/200w.gif', tags: ['cat', 'typing', 'fast', 'work', 'busy', 'computer'] },
  { id: 'animal-3', title: 'Happy Dog Wiggle', url: 'https://media.giphy.com/media/mCRJDo24UvJMA/giphy.gif', previewUrl: 'https://media.giphy.com/media/mCRJDo24UvJMA/200w.gif', tags: ['dog', 'puppy', 'cute', 'wiggle', 'happy', 'excited'] },
  { id: 'animal-4', title: 'Dancing Cat Party', url: 'https://media.giphy.com/media/v6aOjy0Qo1fIA/giphy.gif', previewUrl: 'https://media.giphy.com/media/v6aOjy0Qo1fIA/200w.gif', tags: ['cat', 'party', 'dance', 'fun', 'rave'] },

  // 6. Greetings & Moods
  { id: 'greet-1', title: 'Waving Hello', url: 'https://media.giphy.com/media/mGgVd2q237cQ8Z/giphy.gif', previewUrl: 'https://media.giphy.com/media/mGgVd2q237cQ8Z/200w.gif', tags: ['hello', 'hi', 'wave', 'hey', 'welcome', 'greet'] },
  { id: 'greet-2', title: 'Peace Out Exit', url: 'https://media.giphy.com/media/3oEjI80DSa1grNPTD9/giphy.gif', previewUrl: 'https://media.giphy.com/media/3oEjI80DSa1grNPTD9/200w.gif', tags: ['bye', 'peace', 'leave', 'cya', 'exit', 'disappear'] },
  { id: 'greet-3', title: 'Homer Disappearing in Bush', url: 'https://media.giphy.com/media/jUwpNzg9IcyrK/giphy.gif', previewUrl: 'https://media.giphy.com/media/jUwpNzg9IcyrK/200w.gif', tags: ['homer', 'bush', 'awkward', 'hide', 'bye', 'simpsons'] },
  { id: 'greet-4', title: 'Cheering Crowd', url: 'https://media.giphy.com/media/artj92V8o75VPL7AeQ/giphy.gif', previewUrl: 'https://media.giphy.com/media/artj92V8o75VPL7AeQ/200w.gif', tags: ['cheer', 'crowd', 'hype', 'lets go', 'win', 'stadium'] },
];

/**
 * GET /api/media/gifs/trending
 */
mediaRouter.get('/gifs/trending', requireAuth, async (c) => {
  const limit = Math.min(Number(c.req.query('limit')) || 24, 50);
  const cacheKey = `trending:${limit}`;

  const cached = gifCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return c.json({ ok: true, gifs: cached.data, attribution: 'Family-Safe Campus GIF Catalog' });
  }

  // If GIPHY_API_KEY is configured in env, attempt live GIPHY query
  if (GIPHY_API_KEY) {
    try {
      const gRes = await fetch(`https://api.giphy.com/v1/gifs/trending?api_key=${GIPHY_API_KEY}&limit=${limit}&rating=pg`);
      if (gRes.ok) {
        const gData = await gRes.json() as any;
        if (gData?.data?.length > 0) {
          const liveGifs = gData.data.map((item: any) => ({
            id: item.id,
            title: item.title || 'GIF',
            url: item.images?.original?.url || item.images?.fixed_height?.url,
            previewUrl: item.images?.fixed_height_small?.url || item.images?.fixed_height?.url,
          }));
          gifCache.set(cacheKey, { data: liveGifs, expiresAt: Date.now() + 10 * 60 * 1000 });
          return c.json({ ok: true, gifs: liveGifs, attribution: 'Powered by GIPHY' });
        }
      }
    } catch {
      // Fall through to catalog
    }
  }

  const results = EXPANDED_CAMPUS_GIFS.slice(0, limit);
  gifCache.set(cacheKey, { data: results, expiresAt: Date.now() + 10 * 60 * 1000 });

  return c.json({
    ok: true,
    gifs: results,
    attribution: 'Family-Safe Campus GIF Catalog',
  });
});

/**
 * GET /api/media/gifs/search
 */
mediaRouter.get('/gifs/search', requireAuth, async (c) => {
  const q = (c.req.query('q') || '').trim().toLowerCase();
  const limit = Math.min(Number(c.req.query('limit')) || 24, 50);

  if (!q) {
    return c.json({ ok: true, gifs: EXPANDED_CAMPUS_GIFS.slice(0, limit), attribution: 'Family-Safe Campus GIF Catalog' });
  }

  const cacheKey = `search:${q}:${limit}`;
  const cached = gifCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return c.json({ ok: true, gifs: cached.data, attribution: 'Family-Safe Campus GIF Catalog' });
  }

  // If live GIPHY key exists, query GIPHY API
  if (GIPHY_API_KEY) {
    try {
      const gRes = await fetch(`https://api.giphy.com/v1/gifs/search?api_key=${GIPHY_API_KEY}&q=${encodeURIComponent(q)}&limit=${limit}&rating=pg`);
      if (gRes.ok) {
        const gData = await gRes.json() as any;
        if (gData?.data?.length > 0) {
          const liveGifs = gData.data.map((item: any) => ({
            id: item.id,
            title: item.title || 'GIF',
            url: item.images?.original?.url || item.images?.fixed_height?.url,
            previewUrl: item.images?.fixed_height_small?.url || item.images?.fixed_height?.url,
          }));
          gifCache.set(cacheKey, { data: liveGifs, expiresAt: Date.now() + 10 * 60 * 1000 });
          return c.json({ ok: true, gifs: liveGifs, attribution: 'Powered by GIPHY' });
        }
      }
    } catch {
      // Fall through to catalog search
    }
  }

  // Filter curated library by query terms
  const queryTerms = q.split(/\s+/).filter(Boolean);
  const matched = EXPANDED_CAMPUS_GIFS.filter((gif) => {
    const titleLower = gif.title.toLowerCase();
    const tagMatches = gif.tags.some((tag) => queryTerms.some((term) => tag.includes(term) || term.includes(tag)));
    const titleMatches = queryTerms.some((term) => titleLower.includes(term));
    return tagMatches || titleMatches;
  });

  const finalResults = matched.length > 0 ? matched.slice(0, limit) : EXPANDED_CAMPUS_GIFS.slice(0, limit);
  gifCache.set(cacheKey, { data: finalResults, expiresAt: Date.now() + 10 * 60 * 1000 });

  return c.json({
    ok: true,
    gifs: finalResults,
    attribution: 'Family-Safe Campus GIF Catalog',
  });
});
