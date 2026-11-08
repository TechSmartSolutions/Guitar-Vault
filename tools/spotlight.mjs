// Turns guitar photos into dark "studio spotlight" images, optionally uploading them to Notion.
//
//   node spotlight.mjs            -> writes ../photos/out/<slug>.jpg for review
//   node spotlight.mjs --upload   -> also uploads each image to the guitar's Photo property
//   node spotlight.mjs rg550 ...  -> only the named slugs
//
// The guitar pixels are never regenerated: the guitar is cut out and placed on a new background.
import sharp from 'sharp';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { removeBackground } from '@imgly/background-removal-node';

const W = 1200, H = 1600;         // max output size
const PHOTOS = fileURLToPath(new URL('../photos/', import.meta.url));

// box = [left, top, right, bottom] in the source photo's pixels
const GUITARS = JSON.parse(await readFile(new URL('guitars.json', import.meta.url), 'utf8'));

// Make everything enclosed by the guitar's outline opaque (fixes see-through pickguards etc.).
function fillHoles(alpha, w, h, threshold = 128) {
  const outside = new Uint8Array(w * h);
  const stack = [];
  const push = (i) => { if (!outside[i] && alpha[i] < threshold) { outside[i] = 1; stack.push(i); } };
  for (let x = 0; x < w; x++) { push(x); push((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { push(y * w); push(y * w + w - 1); }
  while (stack.length) {
    const i = stack.pop(), x = i % w;
    if (x > 0) push(i - 1);
    if (x < w - 1) push(i + 1);
    if (i >= w) push(i - w);
    if (i < w * (h - 1)) push(i + w);
  }
  for (let i = 0; i < alpha.length; i++) if (!outside[i]) alpha[i] = 255;
}

// Uses photos/cut/<slug>.png when present (made by cut.py with a stronger model), else the built-in model.
async function removeBg({ slug, src, box }) {
  try {
    return await readFile(join(PHOTOS, 'cut', `${slug}.png`));
  } catch {}
  const [l, t, r, b] = box;
  const crop = await sharp(join(PHOTOS, src)).rotate().extract({ left: l, top: t, width: r - l, height: b - t }).png().toBuffer();
  const blob = await removeBackground(new Blob([crop], { type: 'image/png' }), { model: 'medium', output: { format: 'image/png' } });
  return Buffer.from(await blob.arrayBuffer());
}

async function cutout(g) {
  const { data, info } = await sharp(await removeBg(g)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const alpha = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) alpha[i] = data[i * 4 + 3];
  fillHoles(alpha, w, h);
  for (let i = 0; i < w * h; i++) data[i * 4 + 3] = alpha[i];

  return sharp(data, { raw: { width: w, height: h, channels: 4 } }).trim({ threshold: 10 }).png().toBuffer();
}

// Output is the guitar alone on a transparent background, trimmed tight. The app draws the
// spotlight and floor shadow, so the guitar can fill the whole photo area at any screen size.
async function compose(guitarPng) {
  const fitted = await sharp(guitarPng).resize({ height: H, width: W, fit: 'inside', withoutEnlargement: true }).png().toBuffer();
  const { width: gw, height: gh } = await sharp(fitted).metadata();

  // Dim the guitar toward the bottom and edges, as if lit from a single soft overhead source.
  const shade = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${gw}" height="${gh}">
    <defs><radialGradient id="s" cx="50%" cy="38%" r="75%">
      <stop offset="0.45" stop-color="#000" stop-opacity="0"/>
      <stop offset="1" stop-color="#000" stop-opacity="0.5"/>
    </radialGradient></defs>
    <rect width="100%" height="100%" fill="url(#s)"/></svg>`);

  return sharp(fitted)
    .modulate({ brightness: 0.92, saturation: 0.95 })
    .composite([{ input: shade, blend: 'atop' }])
    .webp({ quality: 88, alphaQuality: 90 })
    .toBuffer();
}

async function notion(path, init = {}) {
  const res = await fetch(`https://api.notion.com/v1${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${process.env.NOTION_TOKEN}`, 'Notion-Version': '2025-09-03', ...init.headers },
  });
  const data = await res.json();
  if (!res.ok) throw new Error(`${path}: ${res.status} ${data.message}`);
  return data;
}

async function upload(pageId, slug, img) {
  const filename = `${slug}.webp`;
  const created = await notion('/file_uploads', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mode: 'single_part', filename, content_type: 'image/webp' }),
  });
  const form = new FormData();
  form.append('file', new Blob([img], { type: 'image/webp' }), filename);
  await notion(`/file_uploads/${created.id}/send`, { method: 'POST', body: form });
  await notion(`/pages/${pageId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ properties: { Photo: { files: [{ type: 'file_upload', file_upload: { id: created.id }, name: filename }] } } }),
  });
}

const args = process.argv.slice(2);
const doUpload = args.includes('--upload');
const only = args.filter((a) => !a.startsWith('--'));
if (doUpload && !process.env.NOTION_TOKEN) throw new Error('Run with --env-file=../.env to upload');

for (const g of GUITARS.filter((g) => !only.length || only.includes(g.slug))) {
  const img = await compose(await cutout(g));
  await sharp(img).toFile(join(PHOTOS, 'out', `${g.slug}.webp`));
  if (doUpload) await upload(g.pageId, g.slug, img);
  console.log(`${doUpload ? 'uploaded' : 'wrote'} ${g.slug}`);
}
