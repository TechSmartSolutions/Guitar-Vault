import { listGuitars } from '../lib/notion.js';

// GET /api/guitars -> { guitars: [...] }
export default async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json');
  if (req.method !== 'GET') {
    res.statusCode = 405;
    return res.end(JSON.stringify({ error: 'Method not allowed' }));
  }
  try {
    const guitars = await listGuitars();
    // Always fresh: favorites change, and Notion photo URLs are short-lived.
    res.setHeader('Cache-Control', 'no-store');
    res.statusCode = 200;
    res.end(JSON.stringify({ guitars }));
  } catch (err) {
    console.error('[guitars]', err);
    res.statusCode = 502;
    res.end(JSON.stringify({ error: 'Could not load guitars from Notion' }));
  }
}
