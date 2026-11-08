# Guitar Collection

Mobile-first, swipeable view of the Notion "Guitars" database. Read-only except the Favorite star, which writes back to Notion.

## Stack

- `public/`: static frontend (vanilla HTML/CSS/JS, CSS scroll-snap carousel)
- `api/guitars.js`: `GET` returns all rows as JSON
- `api/favorite.js`: `POST { id, favorite }` sets the Favorite checkbox
- `lib/notion.js`: Notion REST calls (API version `2025-09-03`, data sources). The token stays server-side.
- `dev-server.js`: zero-dependency local server that runs the same handlers

The project has no npm dependencies and needs Node 20+.

## Run locally

```
cp .env.example .env    # then paste your NOTION_TOKEN
npm run dev             # PORT=3070 npm run dev if 3000 is taken
```

Without `NOTION_TOKEN`, local dev serves sample data from `lib/mock.js`.
To test on a phone, open the "on your phone" URL the server prints. The phone must be on the same Wi-Fi.

## Run in Docker (local desktop)

The app runs in the `guitar-rating` container on **port 8470**. Port 3000 is used by another container on this machine.

```
docker compose up -d --build   # build and start (also after code changes)
docker compose logs -f         # view logs
docker compose down            # stop and remove
```

- Open `http://localhost:8470`, or `http://<this PC's IP>:8470` from a phone on the same Wi-Fi.
- The Notion token is read from `.env` when the container starts. It is not copied into the image.
- `restart: unless-stopped` brings the app back up whenever Docker Desktop starts.

## Deploy (Vercel)

1. `npm i -g vercel`, then run `vercel` in this folder.
2. In the Vercel project settings, add the environment variables `NOTION_TOKEN` and `NOTION_DATA_SOURCE_ID`.
3. Run `vercel --prod`.

Vercel serves `public/` as static files and `api/*.js` as serverless functions. No config file is needed.

## Notion setup

- The integration must be connected to the Guitars database (••• → Connections).
- Add a **Photo** property of type *Files & media*. The first file is used. Until that property exists, the page cover is used.
- Notion-hosted file URLs expire after about 1 hour. The app fetches fresh URLs on every load.

## Security note

There is no auth, so anyone with the URL can toggle favorites. The favorite endpoint only writes to pages in the Guitars data source and only changes the Favorite property.

## Guitar photos

1. Put the original photo in `photos/`. Add a row to `tools/guitars.json` with the photo file, the crop box `[left, top, right, bottom]` in pixels and the Notion page id.
2. Cut out the guitar with the stronger model. The first run downloads about 1 GB.
   `cd tools && .venv/Scripts/python cut.py birefnet-general <slug>`
3. Preview the transparent cutout in `photos/out/<slug>.webp`:
   `node spotlight.mjs <slug>`
4. Upload it to the guitar's Photo property:
   `node --env-file=../.env spotlight.mjs --upload <slug>`

One-time setup: `cd tools && npm install && python -m venv .venv && .venv/Scripts/pip install "rembg[cpu]"`
