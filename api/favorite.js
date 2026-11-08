import { setFavorite } from '../lib/notion.js';

// POST /api/favorite  { id: "<notion page id>", favorite: true|false }
export default async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.statusCode = 405;
    return res.end(JSON.stringify({ error: 'Method not allowed' }));
  }
  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body ?? {};
    const result = await setFavorite(body.id, body.favorite);
    res.statusCode = 200;
    res.end(JSON.stringify(result));
  } catch (err) {
    console.error('[favorite]', err);
    const status = err.status >= 400 && err.status < 500 && err.status !== 401 ? err.status : 502;
    res.statusCode = err instanceof SyntaxError ? 400 : status;
    res.end(JSON.stringify({ error: err instanceof SyntaxError ? 'Invalid JSON' : 'Could not update favorite' }));
  }
}
