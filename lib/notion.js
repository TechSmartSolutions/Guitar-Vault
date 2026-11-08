// Server-side only. Talks to the Notion REST API with the integration token.
import { mockList, mockSetFavorite } from './mock.js';

const API = 'https://api.notion.com/v1';
const NOTION_VERSION = '2025-09-03'; // data-source-aware API version

export const DATA_SOURCE_ID =
  process.env.NOTION_DATA_SOURCE_ID || '9ecf550f-22ab-41e7-b537-8c3d6653e764';

// With no token outside production, serve sample data so the UI can be developed offline.
const useMock = !process.env.NOTION_TOKEN && !process.env.VERCEL && process.env.NODE_ENV !== 'production';

const UUID = /^[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}$/i;
const bare = (id) => String(id).replace(/-/g, '').toLowerCase();

async function notion(path, { method = 'GET', body } = {}) {
  const token = process.env.NOTION_TOKEN;
  if (!token) throw Object.assign(new Error('NOTION_TOKEN is not set'), { status: 500 });

  const res = await fetch(API + path, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      'Notion-Version': NOTION_VERSION,
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw Object.assign(new Error(data.message || `Notion API ${res.status}`), {
      status: res.status,
      code: data.code,
    });
  }
  return data;
}

const plain = (prop) =>
  (prop?.rich_text ?? prop?.title ?? []).map((t) => t.plain_text).join('').trim() || null;

const fileUrl = (f) => (f?.type === 'external' ? f.external?.url : f?.file?.url) ?? null;

function toGuitar(page) {
  const p = page.properties ?? {};
  return {
    id: page.id,
    name: plain(p['Guitar']),
    brand: plain(p['Brand']),
    model: plain(p['Model']),
    pickups: plain(p['Pickups']),
    action: plain(p['Action']),
    setup: p['Set Up']?.select?.name ?? null, // "Poor" | "Needs Improvement" | "Good" | "Excellent"
    score: p['Score']?.formula?.number ?? null, // not displayed; used for ordering
    playability: p['Playability']?.select?.name ?? null, // "Uncomfortable" | "Comfortable" | "Exceptional"
    resaleValue: p['Estimated Resale Value']?.number ?? null,
    favorite: Boolean(p['Favorite']?.checkbox),
    notes: plain(p['Notes']),
    nextSteps: plain(p['Next Steps']),
    description: plain(p['Description']),
    year: plain(p['Year']),
    serial: plain(p['Serial Number']),
    country: p['Country']?.select?.name ?? null,
    // "Photo" (Files & media) wins; the page cover is a fallback until that property exists.
    // Notion-hosted file URLs are signed and expire after ~1 hour.
    photo: fileUrl(p['Photo']?.files?.[0]) ?? fileUrl(page.cover),
  };
}

export async function listGuitars() {
  if (useMock) return mockList();

  const guitars = [];
  let cursor;
  do {
    const data = await notion(`/data_sources/${DATA_SOURCE_ID}/query`, {
      method: 'POST',
      body: {
        page_size: 100,
        start_cursor: cursor,
        // Best first: Score is a Notion formula (0–10) from Set Up + Playability. Ties go alphabetical.
        sorts: [{ property: 'Score', direction: 'descending' }, { property: 'Guitar', direction: 'ascending' }],
      },
    });
    for (const page of data.results) {
      if (page.object === 'page' && !page.in_trash) guitars.push(toGuitar(page));
    }
    cursor = data.has_more ? data.next_cursor : undefined;
  } while (cursor);
  return guitars;
}

export async function setFavorite(pageId, favorite) {
  if (!UUID.test(String(pageId))) throw Object.assign(new Error('Invalid page id'), { status: 400 });
  if (typeof favorite !== 'boolean') throw Object.assign(new Error('favorite must be boolean'), { status: 400 });
  if (useMock) return mockSetFavorite(pageId, favorite);

  // Only allow writes to rows of the Guitars data source.
  const page = await notion(`/pages/${pageId}`);
  if (bare(page.parent?.data_source_id ?? '') !== bare(DATA_SOURCE_ID)) {
    throw Object.assign(new Error('Page is not in the Guitars data source'), { status: 403 });
  }

  const updated = await notion(`/pages/${pageId}`, {
    method: 'PATCH',
    body: { properties: { Favorite: { checkbox: favorite } } },
  });
  return { id: updated.id, favorite: Boolean(updated.properties?.Favorite?.checkbox) };
}
