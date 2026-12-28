# Smart Waste Watch

A web app for Kochi residents to report waste dumped on roads and public spaces. Staff review each
report, assign it to a sanitation worker, and close it only with an after-cleanup photo.
Built from `Smart_Waste_Watch_SRS_and_Build_Prompt.pdf` with Next.js 16, Prisma and SQLite.

## Run it locally

```bash
npm install
cp .env.example .env        # then set SESSION_SECRET to a long random string
npm run setup               # create the database, generate the client, load demo data
npm run dev                 # http://localhost:3000
```

For a production build: `npm run build && npm start`.

## Demo accounts (seeded)

| Role | Email | Password |
| --- | --- | --- |
| Corporation admin | admin@sww.local | Admin@1234 |
| Sanitation worker | worker1@sww.local / worker2@sww.local | Worker@1234 |
| Citizen | citizen1@sww.local / citizen2@sww.local | Citizen@1234 |

Seeded reports are marked **Sample** in the admin screens. `npm run db:reset` restores the demo data.

## What each role can do

- **Citizen** (`/citizen`): report waste with 1–3 photos, a GPS location or a map pin, a category and a size estimate,
  then follow the report's status timeline and get a notification at each step.
- **Worker** (`/worker`): see assigned tasks with map, directions and priority; start a task, add notes, and
  complete it with an after-cleanup photo.
- **Admin** (`/admin`): live overview, review queue (approve / reject / duplicate), assignment and reassignment,
  reopening, duplicate hints, AI-suggestion correction, a map with DBSCAN/K-Means hotspot runs, ward analytics
  with CSV/PDF export, user/ward/category management, configuration and the audit log.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build and server |
| `npm test` | Unit tests (status rules, geo/clustering, validation) |
| `npm run typecheck` / `npm run lint` | Static checks |
| `npm run db:reset` | Reset the database and reload demo data |

## Project layout

- `prisma/`: schema, migrations, seed
- `src/app/api/v1/`: REST API (every route re-checks the user's role and ownership)
- `src/app/{citizen,worker,admin}/`: role portals; `src/app/(account)/` has the profile page (notifications are a pop-up in the header)
- `src/lib/services/`: business logic (reports, tasks, analytics, hotspots, exports)
- `src/lib/ai/`: classifier adapters. The built-in one is a **demo heuristic, not a trained model** (see `AI_MODE` in `.env.example`).
- `storage/uploads/`: private photo storage, served only through `/api/v1/files/[key]` after an access check

## Switching to MySQL

Change `provider` in `prisma/schema.prisma` to `"mysql"`, set `DATABASE_URL` to a `mysql://` URL and run
`npx prisma migrate dev`.
