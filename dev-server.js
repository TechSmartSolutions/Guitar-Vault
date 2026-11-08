// Local dev server: serves /public and runs the same /api handlers Vercel uses.
// `npm run dev` -> http://localhost:3000 (also reachable from a phone on the same Wi-Fi).
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { networkInterfaces } from 'node:os';
import guitars from './api/guitars.js';
import favorite from './api/favorite.js';

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC = join(import.meta.dirname, 'public');
const routes = { '/api/guitars': guitars, '/api/favorite': favorite };
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.json': 'application/json',
};

async function readBody(req) {
  let data = '';
  for await (const chunk of req) data += chunk;
  return data;
}

http
  .createServer(async (req, res) => {
    const { pathname } = new URL(req.url, 'http://localhost');
    const route = routes[pathname];
    if (route) {
      if (req.method === 'POST') req.body = await readBody(req);
      return route(req, res);
    }

    const file = normalize(join(PUBLIC, pathname === '/' ? 'index.html' : pathname));
    if (!file.startsWith(PUBLIC)) {
      res.statusCode = 403;
      return res.end();
    }
    try {
      const content = await readFile(file);
      res.setHeader('Content-Type', TYPES[extname(file)] ?? 'application/octet-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.end(content);
    } catch {
      res.statusCode = 404;
      res.end('Not found');
    }
  })
  .listen(PORT, '0.0.0.0', () => {
    console.log(`Guitar app on http://localhost:${PORT}`);
    // Inside Docker these are the container's internal addresses, not ones a phone can reach.
    if (existsSync('/.dockerenv')) return console.log('  (in Docker: use the host port from docker-compose.yml, e.g. http://<PC IP>:8470)');
    for (const nets of Object.values(networkInterfaces())) {
      for (const n of nets ?? []) {
        if (n.family === 'IPv4' && !n.internal) console.log(`  on your phone: http://${n.address}:${PORT}`);
      }
    }
    if (!process.env.NOTION_TOKEN) console.log('  NOTION_TOKEN not set, serving sample data');
  });
