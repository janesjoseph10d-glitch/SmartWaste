# Smart Waste Watch

A web app for Kochi residents to report waste dumped on roads and public spaces. Staff review each
report, assign it to a sanitation worker, and close it only with an after-cleanup photo.
Built from `Smart_Waste_Watch_SRS_and_Build_Prompt.pdf` with Next.js 16, Prisma and PostgreSQL (Supabase).

## Run it locally

```bash
npm install
cp .env.example .env        # then set SESSION_SECRET and the two database URLs
npx prisma migrate deploy   # create the tables
npx prisma generate         # generate the client
npm run dev                 # http://localhost:3000
```

For a production build: `npm run build && npm start`.

## Demo accounts (local test database only)

`npm run setup`, `db:seed` and `db:reset` load demo data. They wipe the database, so the seed and reset refuse to run
unless both database URLs point to this computer. These accounts do not exist in Supabase.

| Role | Email | Password |
| --- | --- | --- |
| Corporation admin | admin@sww.local | Admin@1234 |
| Sanitation worker | worker1@sww.local / worker2@sww.local | Worker@1234 |
| Citizen | citizen1@sww.local / citizen2@sww.local | Citizen@1234 |

Seeded reports are marked **Sample** in the admin screens. `npm run db:reset` restores the demo data.

## What each role can do

- **Citizen** (`/citizen`): report waste with 1–3 photos, a GPS location or a map pin, a category and a size estimate,
  then follow the report's status timeline and get a notification at each step.
- **Worker** (`/worker`): see assigned tasks in a list and on a map, with directions and priority; start a task, add notes, and
  complete it with an after-cleanup photo.
- **Admin** (`/admin`): live overview, review queue (approve / reject / duplicate), assignment and reassignment,
  reopening, duplicate hints, AI-suggestion correction, correcting a report's location, a map with DBSCAN/K-Means hotspot runs, ward analytics
  with CSV/PDF export, user/ward/category management, configuration and the audit log.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build and server |
| `npm test` | Unit tests. Database tests run too when `TEST_DATABASE_URL` points to a migrated and seeded database on this computer |
| `npm run storage:copy` | Copy local photos to Supabase Storage |
| `npm run typecheck` / `npm run lint` | Static checks |
| `npm run db:reset` | Reset the database and reload demo data |

## Project layout

- `prisma/`: schema, migrations, seed
- `src/app/api/v1/`: REST API (every route re-checks the user's role and ownership)
- `src/app/{citizen,worker,admin}/`: role portals; `src/app/(account)/` has the profile page (notifications are a pop-up in the header)
- `src/lib/services/`: business logic (reports, tasks, analytics, hotspots, exports)
- `src/lib/ai/`: classifier adapters. The built-in one is a **demo heuristic, not a trained model** (see `AI_MODE` in `.env.example`).
- `src/lib/storage.ts`: private photo storage (Supabase Storage, or `storage/uploads/` on this computer), served only through `/api/v1/files/[key]` after an access check

## Database

PostgreSQL on Supabase. Change `prisma/schema.prisma`, then create a migration against a local PostgreSQL database with
`npx prisma migrate dev` and apply it to Supabase with `npx prisma migrate deploy`. A migration that adds a table must also
run `ALTER TABLE "name" ENABLE ROW LEVEL SECURITY;`, otherwise Supabase's public data API may expose it.
Rate-limit counters are in the `rate_limits` table, so limits hold across server instances.

## Maps

MapLibre GL JS draws the maps (`src/components/map/`) from OpenFreeMap tiles with OpenStreetMap data. Place search (Photon)
and directions (OSRM at FOSSGIS) go through `/api/v1/geo/`, for signed-in people only. None of them needs a key or costs
money; they are run on donations and ask for fair use, so directions are limited to one request a second for the whole site.
For heavier use set `GEOCODER_URL` and `ROUTING_URL` to servers of your own. `npm run dev` and `npm run build` first copy
MapLibre's worker file to `public/maplibre/`; run `npm run map:worker` when starting Next.js in another way.

## Photos and email

Both need settings in `.env`, and in Vercel under Project → Settings → Environment Variables. `.env.example` explains each one.

- **Photos**: set `SUPABASE_SERVICE_ROLE_KEY`; the project is taken from `DATABASE_URL`. The private bucket is made with the first photo.
  `npm run storage:copy` copies photos already in `storage/uploads/` to it. Without these settings photos stay in that
  folder, and on Vercel, which wipes its disk, uploads are refused.
- **Password reset emails**: set the `SMTP_*` values and `APP_BASE_URL`. Without them, development prints the link to the
  server log and production says that reset emails are not set up.
