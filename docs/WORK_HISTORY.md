# Smart Waste Watch — work history

How this project was built with Claude Code: where it stands, what is left to do, and what each session changed.

- **Live site:** https://smart-waste-wine.vercel.app
- **Code:** https://github.com/janesjoseph10d-glitch/SmartWaste (public, `master` branch)
- **Requirements:** `D:\Project\Smart_Waste_Watch_SRS_and_Build_Prompt.pdf`
- **Last updated:** 31 Dec 2026, session 40

## Contents

1. [Where things stand](#1-where-things-stand)
2. [Still to do](#2-still-to-do)
3. [Known limitations](#3-known-limitations)
4. [How to run](#4-how-to-run)
5. [All sessions at a glance](#5-all-sessions-at-a-glance)
6. [Session details](#6-session-details)
   - [Phase 1: building the app](#phase-1-building-the-app) (sessions 1–2)
   - [Phase 2: design and phone use](#phase-2-design-and-phone-use) (sessions 3–7)
   - [Phase 3: testing and sharing](#phase-3-testing-and-sharing) (sessions 8–11)
   - [Phase 4: going online](#phase-4-going-online) (sessions 12–16)
   - [Phase 5: finishing the design and the live site](#phase-5-finishing-the-design-and-the-live-site) (sessions 17–40)

New sessions go at the end of the file. Update sections 1, 2, 3 and 5 at the same time.

---

## 1. Where things stand

### The app

| Item | State |
| --- | --- |
| Citizen, worker and admin portals | Built and tested in a browser |
| REST API (`/api/v1`) | Built; every route checks role and ownership again |
| Visual design | Solid, softly raised blue-green cards, buttons and tab bar (session 39) over Kochi's waterfront at night, with lime main buttons (session 38), on every page. Parkinsans titles and buttons (session 35), DM Sans text (session 32), larger on phones (session 34); 8/16/24 px spacing (session 9). Log-in card that turns over to greet (session 24), status labels with icons (session 26), floating tab bar on phones, of the same glass (sessions 6 and 37) |
| Motion | Moving leaves and pollen, light that follows the pointer, a stretching header, scroll reveals and more, in `src/theme/motion.css`. The top bar hides while scrolling down (session 27). The first page of a visit is still until it has loaded (session 28). Off for reduced motion |
| Maps | MapLibre with OpenFreeMap streets: place search, directions, four styles and full screen (session 31), green by default (session 33). Free, without keys |
| Phone use | GPS, in-app camera and report submission work over https (sessions 3 and 4). The location button was checked with a simulated GPS fix |

### Hosting and data

| Item | State |
| --- | --- |
| Live site | On Vercel in Dublin, updated by every push to `master`. Pages, registration and log-in work, also on an Android phone (session 15). On 30 Dec the public pages opened, and the status page reported the database and photo storage as working. **Reset emails do not work yet**, see [Still to do](#2-still-to-do) |
| Database | PostgreSQL on Supabase (Ireland) through Prisma, two migrations, row level security on all tables. It started on 28 Dec with 10 sample wards, 4 categories, 6 settings and one admin account. The old SQLite file is only a backup |
| Photos | In a private Supabase Storage bucket. Uploads from the live site work since 28 Dec (session 18), and the live site can read them since 29 Dec (session 23) |
| Keeping Supabase awake | A scheduled task on this computer and four daily jobs on Vercel read the database, so that the free project is not paused (session 25). Not a guarantee: only the paid plan is never paused |
| Speed | Limited by the distance to the database. In development mode after session 13: most pages 1–4 s, report pages 2–3.5 s (were 9–11 s), assigning a worker about 5 s (was 9 s) |

### Quality checks

| Check | Latest result |
| --- | --- |
| Automated tests | 145 tests pass, database tests included (session 40). The database tests need `TEST_DATABASE_URL`, a seeded database on this computer |
| Types, lint, production build | Pass (session 40), with one intentional lint warning |
| PageSpeed | Performance 95 for the start page and 97 for log-in, 100 for Accessibility, Best Practices and SEO (session 35). The privacy page was last measured in session 28 (97–100). Measured with Lighthouse on this computer, not yet confirmed on Google's own site |
| Pages and maps in headless Chrome | 18 pages at phone and desktop size, 30 map checks and 14 checks of the glass cards pass (session 35), on a test database on this computer |
| Workflow on Supabase | 36 of 36 checks passed on 28 Dec (sessions 12 and 13): sign-in, submit, search, approve, assign, start, complete, reopen, hotspots, 15 pages and data API access |
| Workflow and pages on the current design | 119 API, access and workflow checks and 23 pages at 360, 390 and 1360 px pass on 31 Dec (session 36), on a test database on this computer. Buttons were not clicked one by one |
| Full test on a local PostgreSQL | Passed on 28 Dec (session 13): 171 API, access and page checks, 73 PostgreSQL checks, 48 button and 28 sign-in checks, and 29 screens at phone, tablet and desktop size. **Not repeated since the redesign** |

---

## 2. Still to do

### Settings only the owner can change

1. **Reset emails:** add the `SMTP_*` settings in Vercel and redeploy, then ask for one reset email on the live site.
2. **Passwords:** set the final database and admin passwords, update the database settings in Vercel to match (Project → Settings → Environment Variables) and redeploy. For `DATABASE_URL` there, use port 6543 with `?pgbouncer=true&connection_limit=3&connect_timeout=30`.
3. **Photos on this computer:** paste `SUPABASE_SERVICE_ROLE_KEY` into `.env`, the same key as in Vercel.
4. **Real data:** create the real worker accounts on the admin Users page, and replace the sample wards with the official list.

### Decisions

5. **Database region:** move to a Supabase project in Mumbai while the database is nearly empty, then measure the speed and repeat the workflow test.
6. **MySQL:** check whether the project guide requires it for the final submission. The app uses PostgreSQL.
7. **Prisma 8:** decide on the upgrade, and try it on a separate copy first.
8. **Typeface:** keep the free Parkinsans, or buy a web licence for Batica Sans (session 35). Its files must then stay out of the public repository.

### Checks

9. Try the app on a real iPhone and Android phone, especially the in-app camera, the new maps, the larger text, the stretching header, the raised cards and the motion. So far an Android phone has been used to sign in, open the citizen pages and get a GPS position.
10. Sign in on the live site and try the maps there: search, directions, the worker's map and "Correct the location". Since session 31 they have only been tested on this computer.
11. Check that the keep-awake task has run after a restart of this computer (no restart since 28 Dec), and that the four daily jobs have run in Vercel.
12. Confirm the PageSpeed scores on Google's own site.

### Work

13. Repeat the full API and browser test from session 13 on the new design, and move those scripts into the repository as automated tests.
14. Write the remaining SRS deliverables: API documentation, deployment guide and security checklist, and a demo walkthrough with screenshots.

---

## 3. Known limitations

### Live site and data

- Reset emails need the `SMTP_*` settings on Vercel. Until then the site says that they are not set up.
- A reset email that the mail server refuses is only noted in the server log. The person can ask again.
- Pages and saves are slow while the database is in Ireland.
- If the connection drops during a save, that save fails with "please try again" and nothing is stored. It is not repeated automatically, because it might already have gone through.
- Without `SUPABASE_SERVICE_ROLE_KEY` in `.env`, a copy of the site on this PC cannot show photos uploaded on the live site, and refuses new ones.
- Photos uploaded before the bucket was set up are only on this PC. `npm run storage:copy` copies them.

### Features

- The wards are samples, not the corporation's official list.
- The AI classifier is a demo heuristic, not a trained model. No accuracy is claimed.
- Notifications are in-app only. Live updates use 15-second polling, not push.
- The API lets a citizen edit a report before review and correct the AI category, but the citizen pages have no controls for either yet.
- Admins cannot change another user's profile picture.
- Map tiles, place search and directions come from free public services without a guarantee. If one is down, the map says so and reports still work.
- Directions are limited to one request a second for the whole site, and travel times do not know the traffic.

### Phones and sharing

- On phones 360 px wide, long names on a card can be shortened, and the three buttons for each ward take two rows (sessions 34 and 35).
- GPS and the in-app camera need https: use `npm run dev:mobile` (self-signed, so phones warn once) or a public tunnel link. Over plain http the camera falls back to the phone's camera app.
- Public tunnel links are temporary and need this PC to stay on.

### Technical

- `npm audit` lists 4 high-severity warnings in Prisma's command-line tool. The offered fix is a breaking upgrade to Prisma 8.
- One lint warning stays by design: a full-page redirect to log-in when a session expires.
- During the 27 Dec button test, one browser message (React #412) appeared once with no visible effect. It did not come back in 16 more tries.
- Not tested directly: the late-GPS pin fix, the clearing map warning, and the order of possible duplicates (session 8).
- Safari and Firefox have not been tested. They cannot bend the background behind the rim of a card; their cards are clear, with the same light on the rim (session 30).
- Maps need WebGL 2. A browser without it gets a message and a link to OpenStreetMap instead (session 31).
- The Streets style of OpenFreeMap leaves some harmless warnings about missing icons in the browser console.

---

## 4. How to run

### Development

```bash
npm install
cp .env.example .env        # set SESSION_SECRET and the two database URLs
npx prisma migrate deploy   # create any missing tables
npx prisma generate         # generate the client
npm run dev                 # http://localhost:3000
npm run dev:mobile          # https, for phones on the same Wi-Fi (needs certificates/, see below)
```

`dev:mobile` expects `certificates/dev-key.pem` and `certificates/dev-cert.pem`, created with openssl with the PC's Wi-Fi address in the certificate's subject alternative names. If the Wi-Fi address changes, make a new certificate and update `allowedDevOrigins` in `next.config.ts`.

### Tests and build

```bash
npm test
npm run typecheck
npm run lint
npm run build
```

### Temporary public link

```bash
npm run build
npx next start -p 3001
cloudflared tunnel --url http://localhost:3001   # in a second terminal
```

### Demo accounts

Created by `npm run setup` or `npm run db:seed`, only on a PostgreSQL database on this computer. They do not exist in Supabase.

| Role | Email | Password |
| --- | --- | --- |
| Admin | admin@sww.local | Admin@1234 |
| Worker | worker1@sww.local / worker2@sww.local | Worker@1234 |
| Citizen | citizen1@sww.local / citizen2@sww.local | Citizen@1234 |

---

## 5. All sessions at a glance

The work was first committed to Git in session 12, so earlier sessions have no commits of their own.

| Session | Date (2026) | Result | Commits |
| --- | --- | --- | --- |
| [1](#session-1-foundation-and-api) | 15 Dec | Database, sign-in, services and API | |
| [2](#session-2-finishing-the-app) | 16 Dec | All three portals, first design pass, bugs 1–7 fixed | |
| [3](#session-3-workflow-test-and-green-redesign) | 21 Dec | Bugs 8–14 fixed, green design, phone access over https | |
| [4](#session-4-logo-in-app-camera-and-live-updates) | 22 Dec | Logo, in-app camera, live updates, bugs 15–19 fixed | |
| [5](#session-5-notifications-profile-pictures-and-loaders) | 23 Dec | Notification pop-up, profile pictures, loaders | |
| [6](#session-6-soft-emerald-design) | 23 Dec | Theme files, new fonts, floating tab bar | |
| [7](#session-7-spacing-and-motion) | 23 Dec | Shared spacing values and first motion | |
| [8](#session-8-full-test-and-bug-fixes) | 24 Dec | 24 failed checks fixed, 171 pass | |
| [9](#session-9-spacing-from-a-picture) | 24 Dec | One spacing scale | |
| [10](#session-10-public-link) | 24 Dec | Public link to the production build | |
| [11](#session-11-sign-in-through-ngrok-full-re-test-and-motion) | 27 Dec | Sign-in through ngrok fixed, every page checked | |
| [12](#session-12-github-and-supabase) | 28 Dec | Code on GitHub, database on Supabase | `1d85f9c` `1ddc99a` |
| [13](#session-13-check-up-after-the-move-to-postgresql) | 28 Dec | Lost connections, double saves and speed fixed | `b5cdb8e` |
| [14](#session-14-first-deployment-check) | 28 Dec | Live site deployed in Dublin | `8b46e2d` |
| [15](#session-15-live-sign-in-and-the-leaf-and-glass-design) | 28 Dec | Live sign-in works, leaf and glass design | `50e2b5d` to `deaa0f1` |
| [16](#session-16-hardening-in-three-groups) | 28 Dec | Online photos, email, shared rate limits | `4940c83` |
| [17](#session-17-new-logo-and-sliding-glass-menu) | 28 Dec | Glass logo and icons, sliding menu | `76c8d5c` `b938170` `d0fa400` |
| [18](#session-18-the-new-design-on-the-admin-pages) | 28 Dec | Admin pages in the new design, live photo uploads | `70dc859` `ba5fb5e` |
| [19](#session-19-framed-glass-tried-and-taken-back) | 29 Dec | Framed glass tried and taken back | `fc618a3` `2352e34` `500034e` |
| [20](#session-20-openstreetmap-instead-of-google-maps) | 29 Dec | No more Google Maps links | `42f8829` |
| [21](#session-21-frosted-glass-cards-for-admin) | 29 Dec | Frosted admin cards | `fc0cf8d` |
| [22](#session-22-broken-report-photos) | 29 Dec | Clear message when a photo cannot be shown | `8c784c7` |
| [23](#session-23-photos-on-the-live-site) | 29 Dec | Live photos readable, status check | `85f1d9a` `cf11a12` |
| [24](#session-24-new-log-in-card) | 29 Dec | Log-in card like the video | `c7e2351` |
| [25](#session-25-keeping-supabase-awake) | 29 Dec | Scheduled task and Vercel jobs | `d01b0cd` `4ef0ad7` |
| [26](#session-26-status-labels-without-the-pill) | 29 Dec | Status shown as icon and coloured words | `2bf0b09` |
| [27](#session-27-the-top-bar-hides-while-scrolling) | 29 Dec | Top bar hides and blends | `ffbc862` |
| [28](#session-28-pagespeed-100) | 29 Dec | PageSpeed 97–100 | `fb90bdf` `fc546ac` |
| [29](#session-29-one-notification-entry-per-report) | 29 Dec | One notification entry per report, even tab bar | `0085805` |
| [30](#session-30-liquid-glass-cards) | 30 Dec | Cards like slabs of liquid glass | `917234e` |
| [31](#session-31-interactive-maps) | 30 Dec | MapLibre maps with search, directions and styles | `8b12632` |
| [32](#session-32-new-typography) | 30 Dec | New fonts and text sizes from a table | `5fea342` |
| [33](#session-33-green-map) | 30 Dec | Maps in the site's greens | `94336f5` |
| [34](#session-34-larger-text-on-phones) | 30 Dec | Larger text on phones | `f8a0109` |
| [35](#session-35-a-typeface-like-batica-sans) | 30 Dec | Titles and buttons in Parkinsans | `b9e8d19` |
| [36](#session-36-full-check-up) | 31 Dec | Full check-up, four small fixes | see `git log` |
| [37](#session-37-liquid-glass-tab-bar) | 31 Dec | Liquid glass tab bar with even gaps | `233a128`, `aecd8a9` |
| [38](#session-38-night-city-theme) | 31 Dec | Night city theme | see `git log` |
| [39](#session-39-raised-soft-cards-buttons-and-tab-bar) | 31 Dec | Raised soft cards, buttons and tab bar | `c72fedf` |
| [40](#session-40-motion-for-the-raised-surfaces) | 31 Dec | Motion for the raised surfaces | `41faf20` |

---

## 6. Session details

Oldest first. Each entry says what was asked, what changed and what was checked. Where a later session replaced something, the entry says so.

## Phase 1: building the app

### Session 1: foundation and API

*15 Dec 2026.* Asked: "read the SRS and create a webapp using next.js".

- **Setup:** Next.js 16.5.1 (App Router, Turbopack), Tailwind CSS 4 and Prisma 6.19 with SQLite, so that it ran on Windows without a database server. (PostgreSQL since session 12.)
- **Database,** following SRS §7: users, wards, waste categories, reports, report images, AI predictions, tasks, status history, notifications, hotspot runs and clusters, audit log, app settings.
- **Sign-in:** bcrypt password hashing, signed HttpOnly session cookie (jose), role-based access, password reset tokens, login rate limiting.
- **Services:** report workflow and status rules, duplicate detection, notifications, analytics, DBSCAN and K-Means hotspot clustering (haversine distance), CSV and PDF exports, audit logging.
- **AI adapter:** a clearly labelled demo colour heuristic, a remote-model adapter and a disabled mode. An AI failure never blocks a report.
- **Photos:** private storage with file type, size and dimension checks, re-encoding that strips EXIF and GPS, and access only through an authorised route.
- **API:** the full `/api/v1` endpoint list from SRS §6.2, a request proxy (login redirects, cross-site request blocking), migration and seed.
- **First screens:** global styles, app shell, landing page, privacy notice, login, register, forgot and reset pages, map components.

The session ended on a connection error while the citizen report form was being started.

### Session 2: finishing the app

*16 Dec 2026.* Asked in the morning: "restore the last chat", then "continue". Asked in the afternoon: a professional, responsive design with /caveman, /unslop and /impeccable, and a QA pass to find and fix bugs.

**Portals**

- **Citizen:** dashboard, "My reports" with search and status filter, and a report page with photos, map and timeline. The report form takes 1–3 photos from camera or gallery, GPS with a map pin as fallback, a category including "Not sure" and a size estimate, and shows upload progress and the reference number.
- **Worker:** task list (to do, completed, all, with overdue flagged) and a task page to start a task, add notes and complete it with an after-cleanup photo.
- **Admin:** overview, reports table with filters and CSV export, report page (review, assign and reassign, reopen, edit details, AI correction and re-run, possible duplicates), map with hotspot runs, ward analytics with CSV and PDF export, users, wards and categories, configuration, audit log.
- **Shared:** notifications, and a profile with password change.
- **Earlier code fixed:** Tailwind v4 `@apply` of custom classes broke the production build (moved to `@utility`), two type errors, and references to a missing `docs/AI.md`.

**Design** (later replaced; teal brand and all features kept)

- Idea: civic, exact, steady. Graphite neutrals with deep teal as the only accent, and the reference number as a small "ticket" with a map pin.
- Line icons (lucide) replaced every emoji and symbol. Priority shows as a three-bar meter and reads "Low" instead of `LOW`.
- Uppercase labels, a greeting headline, exclamation marks and trailing full stops were removed; headings went from bold to semibold.
- One coloured trend chart with the busiest day highlighted; ranked lists use neutral bars with only the top row in teal.
- The landing page shows an example report drawn in code instead of a half-empty card.
- New tokens in `globals.css`: neutral ramp, three text roles, one accent, consistent radii, one easing curve, one page fade that respects reduced motion.

**Phones and tablets**

- Fixed bottom tab bar for citizens and workers, slide-in menu for admins below laptop width.
- Admin reports become a card list, filters a two-column grid, and worker actions come first.
- The trend chart scrolls inside its card, and the header no longer overflows at 768 px.

**Bugs fixed**

| # | Bug | Fix |
| --- | --- | --- |
| 1 | Login ignored `?next=/notifications` and `?next=/profile` | Shared account pages are allowed as return targets |
| 2 | The review panel kept a decision that was no longer allowed after "Mark under review", so the next submit failed | The panel resets when the report status changes |
| 3 | Workers saw "Submitted by You" for the citizen's step | The label depends on who is viewing ("Citizen" for staff) |
| 4 | Assignment accepted a due date in the past | The server rejects it; the date picker starts at today |
| 5 | Overview tiles counted status groups but linked to a single status | Filters accept a comma-separated status group; tiles link to exactly what they count |
| 6 | Reassigned and cancelled tasks showed raw status codes | Labels added |
| 7 | The AI panel listed empty rows such as "Error: Not given" | Empty optional rows hidden |

**Checked**

- 25 unit tests added (status rules, geo and clustering, validation), and a real README.
- API run: submit → approve → assign → start → complete with photo, with a notification to the citizen at each step. Single-use reset tokens and cross-site blocking also checked.
- A headless Chrome script drove the real forms as every role: registration, reports with GPS and photo, search, access by other users, invalid uploads, profile and password, review, assign, edit, reopen, worker steps, notifications, user, ward and category creation, settings, hotspots, filters, audit log, logout and wrong password.
- A second script loaded every page for every role at four widths and looked for console errors, failed requests and overflow. These scripts are not in the repository.

## Phase 2: design and phone use

### Session 3: workflow test and green redesign

*21 Dec 2026.* Asked: run the app and find the admin login; find and fix all bugs that affect functions and workflow; restyle after `image.png` without changing content or functions; fix location, padding and add a pop-up on mobile; make a shareable link.

**Bugs fixed.** A scripted API test drove the full lifecycle as citizen, admin and two workers, including reassigning during a task, reopening, rejecting, marking as duplicate, invalid input and permissions. It failed 7 of 30 steps before the fixes and none after.

| # | Bug | Fix |
| --- | --- | --- |
| 8 | Admin "Edit details" kept the old priority after approving or assigning with a new one, so saving any edit put the old one back (also in the AI correction form) | Forms reset whenever the report changes |
| 9 | Editing a report whose ward or category had been deactivated silently cleared it | The current value stays selectable, marked "(inactive)" |
| 10 | After a report was reopened, the worker's completed task vanished from "Completed" and its page said "reassigned" | Completed tasks stay in the worker's history with a "reopened" notice |
| 11 | A worker whose task was reassigned could still see the new worker's task and notes | Workers see only their own tasks |
| 12 | Sending a rejected or duplicate report back to review kept the old rejection reason | The reason is cleared |
| 13 | Adding a second or third photo broke the earlier previews | Preview images are released only when removed or on leaving the page |
| 14 | An unknown ward or category id in a report edit, profile update or user form caused a 500 error | Checked first; returns a 400 with a field message |

**Design** (replaced in session 6; content and functions unchanged)

- Leaf-green palette (`#138a3e`), Nunito font, borderless white cards with soft shadows, soft grey inputs, bold rounded buttons.
- Green header with a "Hello, *name*" greeting and an initials avatar; round notification and sign-out buttons.
- Phone tab bar with a raised round "Report waste" button, tinted status pills, and pill controls for tabs and review choices.
- Sign-in card rising over a green band; the admin sidebar highlights the active section in solid green.

**Phones**

- **Location:** phone browsers only allow it on https, and the Wi-Fi link was plain http. Added `npm run dev:mobile` (https with a self-signed certificate in `certificates/`, ignored by Git), clearer error messages, and a quicker network fix when precise GPS times out.
- **Spacing:** full-width buttons, narrower label column, tighter pages, room for notches and home bars, and the development "N" badge hidden.
- **Pop-up:** "Report submitted successfully" with the reference number slides in and closes after about 7 seconds.

**Sharing**

- `allowedDevOrigins` in `next.config.ts` lists the Wi-Fi address and the tunnel domains, so that the development server can be opened through them.
- Wi-Fi link: `https://<PC Wi-Fi address>:3000` with `npm run dev:mobile`, with a one-time certificate warning on the phone.
- Public link: a Pinggy SSH tunnel (`ssh -p 443 -R0:localhost:3000 a.pinggy.io x:localServerTls:localhost`). The free plan ends after 60 minutes and shows an "Enter site" notice first. localhost.run was tried before, but its free tier was too slow to load the app.

### Session 4: logo, in-app camera and live updates

*22 Dec 2026.* Asked: run and share the app; remove the home-page header; an in-app camera like a phone camera; fix "Use my current location"; a new logo; a supplied colour and type system; padding and motion; tidy "What kind of waste?"; remove all demo reports; fix new reports not reaching the admin.

**Features**

- **In-app camera** (`components/camera-capture.tsx`): full-screen preview with focus corners, zoom (hardware where supported, otherwise digital), shutter, last-shot thumbnail, front/back flip and torch where available. Used for reports (up to 3 shots in a row) and the worker completion photo. It falls back to the phone's camera app on plain http or when permission is refused.
- **Live updates** (`LiveRefresh` in `components/shell-client.tsx`): signed-in pages fetch their data again every 15 seconds while visible and when the tab regains focus. They pause while a form field has focus and keep typed input.
- **Admin notifications:** a new report now notifies every active admin.

**Bugs fixed**

| # | Bug | Fix |
| --- | --- | --- |
| 15 | "Use my current location" stayed disabled for up to about 32 s, or for ever if the permission prompt was ignored | The button is always enabled, each click starts a new request, timeouts are 8 s + 10 s, and a blocked permission is detected at once |
| 16 | Location errors were hidden once a pin existed, so a failed click looked like nothing happened | Errors are always shown, with the unblock steps for a computer, Android or iPhone |
| 17 | New reports never appeared on an open admin page, and admins got no notification | Admin notification on submit, and live updates |
| 18 | Long addresses made the phone page wider than the screen | List grids are held to the screen width |
| 19 | Rapid camera shots could drop photos | The photo list is read from a value that updates at once |

Cause of the location complaint: once a browser blocks location for a site, it never asks again, and the user has to allow it in the site settings. `localhost` counts as secure; the Wi-Fi `http://` address cannot use location at all.

**Design** (colours and fonts replaced in session 6)

- New logo from `D:\Project\image copy 2.png`, exported as `public/logo.png`, `favicon.png`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png` and a maskable icon. The old `public/icon.svg` is unused but kept.
- Supplied palette in `globals.css`: emerald `#064E3B`, teal `#0F766E`, lime `#84CC16`, eco green `#10B981`, slate neutrals (`#F8FAFC`, `#1E293B`, `#E2E8F0`). Success text uses `#047857` instead, because `#10B981` is too faint on white. Teal is called `teal`, because `secondary` already meant grey text.
- Plus Jakarta Sans headings and Inter text: page titles 32 px (26 px on phones), card headings 18 px, buttons 14 px, labels 13 px. Cards 16 px and buttons 10 px radius. Lime only for highlights.
- "Your reports" header removed from the citizen home page. Report and task lists became separate cards of one shape. Phone filters fit on one row.
- "What kind of waste?": an icon per category matched on its name, two columns on phones, "Not sure" at full width, a clearer selected state.
- Motion: lists cascade in (`.stagger`), cards lift (`.lift`), numbers count up (`components/count-up.tsx`), chart bars grow. All off for reduced motion.

**Data deleted on request (cannot be undone)**

- The seven unused "QA Cat …" waste categories.
- All 53 reports with their 69 photos, 30 tasks, 204 status-history rows, 53 AI predictions, 109 report notifications and 11 hotspot runs. Accounts, wards, categories and the audit log were kept.

**Sharing:** a Cloudflare quick tunnel, `cloudflared tunnel --url http://localhost:3000`. Its address changes each time; `*.trycloudflare.com` is in `allowedDevOrigins`.

**Checked:** in headless Edge, the location button with a simulated GPS fix and with permission blocked, screenshots of all roles at 390 and 1366 px, and an open admin page receiving a new report within 15 s. The test reports were deleted afterwards. Types and lint clean; 27 unit tests pass.

### Session 5: notifications, profile pictures and loaders

*23 Dec 2026.* Asked: a shareable link; one design from the green reference (`image.png`) and the navy glass reference (`theme.jpg`); notifications as a pop-up with a clear button; the font from `image copy.png`; clear completed reports for citizens; profile pictures; a loader on all buttons; a glass tab bar like `image copy 4.png`. The brief named Kotlin/Compose; this is a Next.js web app, so it was applied here.

**Features**

- **Notifications:** a pop-up under the bell with clear per item, "Clear all" and read on tap. The `/notifications` page and the worker "Updates" tab were removed; old links go to the user's home page.
- **Clear completed reports:** hides them from the citizen's own lists (`reports.citizen_cleared_at`). Nothing is deleted, staff still see them, and a reopened report returns.
- **Profile pictures:** add, change or remove on the Profile page (`users.avatar_key`, `POST`/`DELETE /api/v1/auth/avatar`). Cropped to 512 px, metadata stripped, old file deleted, visible to the owner and admins only. Initials are the fallback. The privacy notice mentions it.
- **Loaders:** `src/components/button.tsx` (`Button loading`, `LinkSpinner`, `FilterButton`, `DownloadButton`). Only the pressed button spins and related ones are disabled. Use these for any new button that waits on the server.
- **Not built:** live detection boxes in the camera. Photos are analysed after upload, so there is nothing real to draw.

**Design: "Emerald Ocean Glassmorphism"** (replaced in session 6)

- Tokens in `src/app/globals.css` with a light and a dark scope under the same names, so components take the right text colour from where they sit.
- Hero panels on the citizen and worker home screens, a profile header, an AI confidence meter, a bottom bar for admins on phones, a splash screen in the installed app, and a glass pill as phone tab bar (`glass-bar`, `glass-rim`).
- Changed for contrast (4.5:1): the button gradient ends at `#0A8558`, not `#10B981`; secondary text is `#536A63`, not `#647C75`.
- Heading font Reef Bold (`src/app/fonts/`, licence note beside it).

**Checked:** built and tried in a separate copy with sample data first, and the database was backed up before each migration. In headless Chrome: all screens at four widths, the tab bar at 390 and 320 px, notification clearing, clear completed, profile pictures (bad files, access by other users) and about 20 loaders on a slowed connection. 27 unit tests, types, lint and build pass. **Not checked:** a real phone, every admin form's loader, and the pop-up refreshing itself.

**Sharing:** a Cloudflare tunnel again. The demo passwords, including the admin's, appeared unchanged while the link was public.

### Session 6: Soft Emerald design

*23 Dec 2026.* Asked: a full visual redesign from a written brief for Kotlin/Compose, applied to this web app. The brief's reference screenshot was not in the project folder. No API, database, sign-in or route changes. (Canvas and glass replaced in sessions 15 and 18.)

- **Theme files** in `src/theme/`, one per file named in the brief: `colors.css`, `type.css`, `shape.css`, `gradients.css`, `glass.css`, plus `motion.css`. `globals.css` imports them.
- **Components:** `card`, `btn-*`, `brand-band`, `TabBar`, `input`, `card-solid`, `StatusChip`, `StatCard`. Leaf art in `src/components/leaf-art.tsx` (no longer in the project).
- **Canvas:** deep emerald for citizens, workers and sign-in; soft mint for admin.
- **Fonts:** Manrope headings, Inter for the rest. `src/app/fonts/Reef-Bold.ttf` is no longer used.
- **Screens:** sliding emerald disc in the tab bar, My reports grouped by day on a timeline, success card with an animated tick, framed camera preview, dashed photo area, leaf empty states.
- **Changed for contrast (4.5:1):** supporting text on emerald is `#D1FAE5`, not `#A7C9B7`; small error text is `#B91C1C`, not `#DC2626`; reading cards are nearly opaque instead of 24–38%; primary buttons on emerald are fresh green with dark text. Blur only on the header, tab bar and hero panels, with solid fallbacks.
- **Checked:** headless Chrome with sample data: citizen, worker, admin and public pages, most at 390 and 1366 px, the citizen home also at 320 px, and a report with the in-app camera. **Not checked:** a real phone, the installed app's splash.

### Session 7: spacing and motion

*23 Dec 2026.*

- **Spacing:** the card inset and the gap between cards come from `--pad` and `--gap` in `src/theme/shape.css`. Dropdowns have their own arrow, filter fields fill the row on phones, table columns line up with the card inset. (Values changed in session 9.)
- **Tab bar:** no spinner; the disc glides to a tab as soon as it is tapped. Menu links show a soft tint until the page is ready.
- **Motion:** pages fade in (`PageEnter`), cards rise on scroll, filter tabs slide (`src/components/pill-tabs.tsx`), the bell swings when something is unread, the notification panel drops in, the hero leaves sway. All off for reduced motion.
- **Worker cards** say "Overdue · date", so that the due date fits on one line.

## Phase 3: testing and sharing

### Session 8: full test and bug fixes

*24 Dec 2026.* Asked: "run full test and find bugs and errors: fix it all".

- **Uploads:** a report with more than 10 MB of photos was refused (Next.js proxy limit); the limit now follows `MAX_UPLOAD_MB`. Damaged photos get a clear message. A very rough GPS fix no longer blocks a report.
- **Privacy and security:** citizens no longer see worker names or staff instructions in the timeline. Changing or resetting a password signs out other devices. A reset link works once and cancels older ones. Password changes are rate limited. Password forms can no longer put the password in the address bar.
- **Dates:** days are counted in India time everywhere (`src/lib/dates.ts`). Reference numbers showed yesterday's date between midnight and 5:30 am.
- **Crashes:** impossible dates, huge ids or page numbers, and two people saving the same email or ward code at once no longer give a server error. One wrong filter no longer switches off the others.
- **Workflow:** two reports cannot be duplicates of each other; reopening a closed report asks for its reason; a stuck AI analysis can be run again; long date ranges chart the latest 400 days.
- **Smaller:** a late GPS answer no longer moves a hand-placed pin; a cleared landmark shows as not given; the nearest possible duplicates are always listed; tasks without a due date sort last; the map warning clears when tiles load again; duplicate React keys in the bell removed; new "Page not found" and "could not load" pages.
- **Checked** on a copy of the sample database: 171 API, access and page checks (24 failed before the fixes, none after), a click-through of every role, and all pages at phone and desktop size. `tests/regressions.test.ts` added.
- **Open:** `npm audit` lists 4 packages of the Prisma command-line tool; the fix needs Prisma 8.

### Session 9: spacing from a picture

*24 Dec 2026.* Asked: "change the padding more like this" (`padding.png`). Only spacing changed.

- **One scale:** 8 px between related items, 16 px between controls, 24 px between groups. Card inset 16 px (20 px on desktop), list rows and tiles 12 px, slightly less on phones under 360 px. The values are `--pad`, `--row` and `--gap` in `src/theme/shape.css`.
- **Buttons and fields** stay 44 px high, taller than in the picture, so that they are easy to tap.
- **Checked:** the main pages of every role at 320, 390, 768 and 1366 px: no overflow. Unit tests, types, lint and build pass.

### Session 10: public link

*24 Dec 2026.* Asked: "make a public link".

- **Link:** a Cloudflare quick tunnel, now to the production build on port 3001: faster on phones and without developer tools. Port 3000 stays the development server. Both used the same real database.
- **Limits:** the address is random and changes each time, so it is not recorded here. It works only while this PC, the server and the tunnel run. Code changes appear only after a rebuild and restart.
- **Checked over the internet:** home, register and sign-in pages load, a wrong password is refused, and requests from other sites are blocked.
- **Found:** all five sample accounts, including the admin, still used the published demo passwords. (Those accounts were not copied to Supabase in session 12.)

### Session 11: sign-in through ngrok, full re-test and motion

*27 Dec 2026.* Asked: "the sign in page is not working properly", then test everything, check every page and fix what is found, then add some motion.

**Sign-in**

- **Cause:** the site was opened through an ngrok address that was not in `allowedDevOrigins`. The development server refused to send its scripts there, so the button only reloaded the page. Register and forgot password were affected too. ngrok is now allowed in `next.config.ts`; any other tunnel service has to be added there as well.
- A form sent before the page's scripts have loaded now shows a message instead of silently reloading (`src/proxy.ts`).

**Other fixes**

- **Settings:** a blank box was saved as 0 (the AI confidence threshold); it is now refused.
- **Admin forms** said "correct the highlighted fields" with nothing highlighted for priority levels, password reset, ward and category rename, and hotspot values. They now give the reason.
- **Users:** a blank phone number in `PATCH /api/v1/admin/users/[id]` now removes the number.
- **"Reports per day"** hid its newest days on Ward analytics and on phones; it now fits on desktop and opens at the newest days on phones. When days tie, the latest is highlighted.
- **Filters:** after "Clear filters" or "Reset" the boxes kept the old choices. Fixed on all six filter forms.
- **Audit log:** an address with a repeated filter crashed the page, and a page number past the end showed an empty list.
- **Reset password:** an incomplete or expired link now offers a new one.
- **Texts:** "1 reports" is now "1 report", number labels on the green panels are easier to read, and two cut-off example texts are shorter.
- **Sample data** (`prisma/seed.ts`) could give a report steps dated in the future. Fixed for the next seed; the database was not touched.

**Motion** (`src/theme/motion.css`; all off for reduced motion)

- Start page: heading, text and buttons come in one after another, the pin drops on the example map, its steps appear in turn, and the "How it works" lines draw on scroll.
- Report progress: dots pop in and steps slide in; the current step pulses while the report is open.
- Map pins drop into place, wrong fields give a short nudge, added photos and messages pop in, and a chosen category's icon hops.
- Report photos zoom slightly on hover, admin rows come in one by one, and the plants on the sign-in and success screens sway.

**Checked:** on a separate copy with sample data, all 29 page views at phone, tablet and desktop width, 48 button checks, 39 unit tests, types, lint and build. The "could not load" page was tested by breaking a test database. **Not checked:** a real phone, and signing in by hand through the real ngrok link (its address was simulated).

## Phase 4: going online

### Session 12: GitHub and Supabase

*28 Dec 2026.* Asked: push the project to GitHub, then use Supabase for the database.

- **GitHub:** all work so far was committed and pushed to a public repository, without `.env`, the local database, uploaded photos and certificates. GitHub refused the first push because it would have shown a private email address, so commits use the GitHub no-reply address.
- **Fresh start on Supabase:** 10 sample wards, 4 categories, 6 settings and one new admin. The demo and QA accounts and the 7 old reports were not copied; they remain in `prisma/dev.db`, which the app no longer uses.
- **Migration:** one PostgreSQL migration replaced the three SQLite ones. It turns on row level security for every table, so that Supabase's public data API cannot read them.
- **Adjusted for PostgreSQL:** the address and audit log searches ignore upper and lower case, and multi-step saves may take up to 30 seconds (the default of 5 was too short).
- **Protection:** `db:seed` and `db:reset` refuse to run on a database that is not on this computer (`prisma/assert-local.ts`), because they wipe everything and create accounts with known passwords.
- **Connection:** the session connection (port 5432) took about 230 ms per query, against 1,140 ms on port 6543.
- **Photos** stayed in `storage/uploads/` on this PC. (Online since session 16.)
- **Checked:** 36 workflow, page and access checks against Supabase with temporary accounts, all removed afterwards; 39 unit tests, types, lint and build. **Not checked:** clicking through in a browser, a phone, and the API checks from session 8.

### Session 13: check-up after the move to PostgreSQL

*28 Dec 2026.* Asked: "go for full check up. find bugs and error and fix it." All the source was read again.

- **Lost connections:** after the database closed its connections, every page kept failing. The app now drops dead connections and reads again. A real internet drop during testing confirmed it: the save in progress was undone completely and the app carried on without a restart.
- **Two people saving at once:** a report could end up with two current workers, work notes could be lost, and a worker could be deactivated while being given a task. Saves on the same report now wait for each other.
- **Error 500 on unusual input:** ids above 2,147,483,647, text with a NUL character or half an emoji, and dates in year 0 are now cleaned, ignored or refused with a reason.
- **Search:** `%` and `_` matched everything; they are ordinary characters now.
- **Hidden messages:** on a phone, the message after pressing the button at the bottom of a long form was off the screen. The page now scrolls to it.
- **Speed:** a report loads in one query instead of eleven, other pages ask their questions side by side, and a hotspot run saves all clusters at once.
- **Order:** notifications, charts and lists with equal values keep a fixed order.
- **Checked** on a throwaway PostgreSQL database on this computer: the first run failed 4 of 171 API checks and 51 of 62 new PostgreSQL checks, many with the same few causes. The final results are under [Quality checks](#quality-checks). **Not checked:** a real phone, and the browser tests against Supabase itself.

### Session 14: first deployment check

*28 Dec 2026.* Asked: update everything in Vercel, Supabase and GitHub, and update this file.

- **GitHub:** the session 13 fixes were pushed (`b5cdb8e`).
- **Vercel:** built and deployed without errors. `vercel.json` runs the app in Dublin, close to the database, instead of the United States. A `vercel-build` script makes the database client again on every build.
- **Supabase:** nothing to change; the database already matched the code.
- **Found:** signing in on the live site gave a server error, most likely because the database settings were never added in Vercel. (Fixed in session 15.)
- **Found:** Vercel keeps no files and accepts at most about 4.5 MB per upload, so photos needed online storage and had to be made smaller before sending. (Done in session 16.)

### Session 15: live sign-in and the leaf and glass design

*28 Dec 2026.* Asked: restyle the map card on the start page from two pictures, fix signing in on the live site, rebuild the background and glass from a six-screen picture with motion, fix the header when the page is pulled down, and fix the plain-looking glass on a phone.

- **Sign-in on the live site:** the site now says which kind of database problem it has: settings missing, example settings still in place, address not readable, or wrong password. Special characters typed plainly in the database password are accepted. Once the settings in Vercel were corrected, signing in worked (`258cbc6`, `e85d02a`, `bec770c`).
- **Map card on the start page:** first frosted glass, then dark glass with an inset map (`50e2b5d`, `d57941e`).
- **Design:** the public, sign-in, citizen and worker pages are clear glass over a dark leaf canopy, with moving leaves, pollen, an opening animation and light that follows the pointer. The leaf pictures were made for this project. Admin pages stayed light mint until session 18 (`b432396`).
- **Header:** pulling a page down past its top left a gap above the bar. Now its top edge stays put and the glass stretches with the pull (`3932bcc`, `e5f5cf1`).
- **Glass on phones:** an Android phone showed flat green boxes, whose colours matched the backup style for devices that ask for less transparency. Such devices now keep the blurred glass with a slightly darker tint, and the glass is clearer everywhere (`d9c6b51`).
- **Buttons and wording:** a refused sign-in makes the button shake and say "Nope"; it was black for a moment, then went back to its own colour (`a7b56c3`, `cf267bb`). Pages say "Log in" instead of "Sign in" (`21ef5f2`), and the start page and new-account page say "Sign in" instead of "Register" (`deaa0f1`). These four commits were added to this entry later, from Git.
- **Checked:** 63 unit tests, types and build. The changed screens at phone and desktop size, with "reduce transparency" off and on; the header pull in Edge on five pages; scrolling with the processor slowed down 4× (smooth, apart from a few slower frames on the profile page); one report from start to finish on the local test database. **Not checked:** the last two header and glass fixes on a real phone, and the full test from session 13.

### Session 16: hardening in three groups

*28 Dec 2026.* Asked: carry out the 19 fixes in the prompt file, in three groups, and check the results. Chosen for this: Supabase Storage for photos, SMTP for email, and PostgreSQL for rate limits.

**1. Deployment**

- **`.env`:** the old SQLite address is gone, and the square brackets of Supabase's template around the password are removed, so command-line tools can connect.
- **Photos:** stored in a private Supabase Storage bucket, or in `storage/uploads/` when it is not set up. The browser makes them smaller first, so that a request stays under Vercel's limit of about 4.5 MB. `npm run storage:copy` moves existing photos.
- **Reset emails:** sent over SMTP. A production server never prints a reset link.

**2. Hardening**

- Wrong numbers in the settings fall back to safe defaults. A wrong `pageSize` gives 20 reports.
- Rate limits are counted in the new `rate_limits` table, so all server instances share them. They now cover AI retries and junk log-in requests. Reset emails are limited to 5 an hour per address.
- Active tasks come before completed ones. A completion note has at most 500 characters on the server too.
- A report cannot be marked a duplicate of a rejected report, or be part of a chain.
- Smaller fixes: naming a direct Supabase address with digits, earlier camera shots losing their picture, the camera closing timer, and the map pin's tip.

**3. Scale and comfort**

- Open pages ask one small question (`/api/v1/updates`) and reload only when something changed. They wait while a form has unsaved text.
- Uploads stop after a minute without progress, photos without a type are accepted by name, and a worker whose session ended goes to log-in and back.
- One damaged setting no longer resets the others. Exports keep to the chosen ward; the PDF writes Malayalam and shortens long names.
- Hotspots compare only nearby reports, the daily trend is counted in the database, and the Users page is split into pages.
- New indexes, and a database rule that a report has one active task at most.
- Keyboard focus stays inside the camera and the admin menu and returns afterwards. "Clear all" asks first. Wrong fields are marked in the admin report forms.

**Checked:** 23 API checks and 19 browser checks on a production build, with a local database and stand-ins for Supabase Storage and the mail server. **Not checked:** the real bucket and a real mailbox, because their keys were not set yet, and a real phone.

## Phase 5: finishing the design and the live site

### Session 17: new logo and sliding glass menu

*28 Dec 2026.* Asked: publish the new glass logo, icons and splash; make the highlight in the desktop header slide like liquid glass.

- **Logo:** the new logo, app icons and splash are live (`76c8d5c`).
- **Menu:** the main links for citizens and workers sit in a glass channel, and one glass droplet slides to the clicked link, stretching on the way (`GlassNav` in `shell-client.tsx`, `.glass-nav` in `glass.css`). Phones keep their tab bar (`b938170`).
- **Report waste** on the citizen home page stands out more (`d0fa400`; added to this entry later, from Git).
- **Checked:** unit tests, types, lint and build; in Chrome, every link, a click during a slide, 768 and 1280 px, reduced motion and reduced transparency. **Not checked:** Safari and Firefox.

### Session 18: the new design on the admin pages

*28 Dec 2026.* Asked: "why does this page looks the same as before. apply the changes to all pages admin , worker".

- **Why it looked the same:** session 15 left the admin pages light on purpose.
- **Admin pages:** all nine screens and the admin profile use the leaf canopy and clear glass, a little denser because they hold tables, forms and figures. The light canvas is gone.
- **Sliding glass:** the droplet also slides in the admin side menu, the admin phone menu and the filter tabs (`src/lib/client/droplet.ts`).
- **Highlighted buttons:** Start task and Mark completed for workers, Assign for admins, in the style of Report waste.
- **Photos on the live site:** uploads work since `SUPABASE_SERVICE_ROLE_KEY` was added in Vercel. One key is enough; the address is worked out from the database settings (`70dc859`).
- **Checked** in headless Chrome on a local database: every admin page and three worker pages at desktop and phone size, phones also with reduced transparency. Contrast is 4.5:1 or better, nothing overflows, and nothing slides with reduced motion. **Not checked:** Safari, Firefox and a real phone.

### Session 19: framed glass, tried and taken back

*29 Dec 2026.* Asked: "make it all glass morphism. do that for all pages", then "match this photo on all pages" with three pictures, and after seeing it live: "go back. don't change any thing".

- **Tried (`fc618a3`):** every page in one large pane of frosted glass with leaves around it, lighter cards, outlined secondary buttons, and photo and location side by side on the report form. On phones, frosted cards without the frame. It passed the tests and was live for a short time.
- **Taken back (`2352e34`):** the code went back to exactly what it was after session 18 (`ba5fb5e`). Reports, photos, accounts and the database were not touched.
- **To bring the frame back:** `git revert 2352e34`.
- **Checked after going back:** build, types, lint and 102 unit tests pass. The 9 database tests were skipped in that run; they last passed on the framed version.

### Session 20: OpenStreetMap instead of Google Maps

*29 Dec 2026.* Asked: "use open map instead of google map". Every map inside the app already used OpenStreetMap; only two links still opened Google Maps.

- **Open in maps** (admin report page) opens openstreetmap.org with a marker on the place.
- **Directions** (worker task page) opens OpenStreetMap driving directions. The button reads the worker's position first, because OpenStreetMap does not fill in the start by itself. If that fails, only the destination is filled in. The route is a list and a line; there is no spoken navigation.
- **Checked:** types, lint, 106 unit tests and build pass; the 9 database tests were skipped. The button was tried in headless Chrome with position allowed, refused, missing and slow, and with new tabs blocked. **Not checked:** a real phone.

### Session 21: frosted glass cards for admin

*29 Dec 2026.* Asked: "make the floating cards glass, glassmorphism, in admin side".

- **Changed:** cards on every admin page and the admin profile are frosted glass: a pale frost, a stronger blur, a bright rim and a deeper shadow. Small text on them is slightly lighter. Citizen and worker pages are unchanged.
- **Where:** the `.on-dark.desk` rules in `src/theme/gradients.css`, with denser versions in `src/theme/glass.css` for reduced transparency and for browsers that cannot blur.
- **Checked** in headless Chrome: ten admin pages at desktop size, phone size, and phone size with reduced transparency. The lowest contrast is 4.6:1 and nothing overflows. Types, lint, 115 tests including the 9 database tests, and build pass. **Not checked:** Safari, Firefox and a real phone.

### Session 22: broken report photos

*29 Dec 2026.* Asked: "images are broken. when clicked it show pretty print error" (Chrome's view of the raw error reply).

- **Photos are safe:** the three photos of the report from 28 Dec, 11:20 pm, are in the Supabase bucket.
- **Cause on this computer:** `SUPABASE_SERVICE_ROLE_KEY` is empty in `.env`, so a copy of the site running here reads the online database but looks for photos in the local folder. Fix: paste the same key as in Vercel and restart. The live site had a separate problem, see session 23.
- **Clearer failures:** a photo that cannot be shown is a tile with the reason and a Try again button. List thumbnails become an icon, profile pictures the initials (`src/components/photo.tsx`). The server says that online storage is not connected, instead of "missing".
- **Checked:** types, lint, 116 tests including the 9 database tests, build, and 8 browser checks on a local database without the key. **Not checked:** photos on the live site, which needs an admin sign-in.

### Session 23: photos on the live site

*29 Dec 2026.* Asked: "make sure to upload photos to live, and fix this", with a picture of "Photo storage cannot be reached right now".

- **Live site:** photos could not be read from the bucket, although the files were there. Downloads now use Supabase's documented address (`object/authenticated/…`) and try a second time. After this change the live site reads the newest photo. The exact earlier cause is not known: it was only in Vercel's log.
- **Status check:** `GET /api/v1/health` says whether the site can reach the database and read the newest photo, and in one word what is wrong (`key-refused`, `key-malformed`, `timeout`, …). It never shows a setting.
- **Uploads always go online:** a copy on this PC that uses the online database without the storage key refuses photos with a clear message, instead of saving them only here.
- **Pasted settings:** quotes, spaces and extra paths in the storage settings are tidied up.
- **Checked:** types, lint, 118 tests including the 9 database tests, and build. **Not checked:** a new upload on the live site, which needs a sign-in.

### Session 24: new log-in card

*29 Dec 2026.* Asked: "make the login like this, but keep the color", with a 16-second screen recording.

- **Like the video:** logo on the card, "Welcome back", labels that move up inside the fields, an eye that shows the password, four bars that fill while typing, a button that closes to a spinner and then a green tick, and a card that turns over to "Hi (name)" with confetti. The colours, the glass and the leaves are the site's own.
- **Different on purpose:** no Google, Apple or Passkey buttons, because the site has no such sign-in; "Create a citizen account" is there instead. The greeting shows the real name, picture and number of new notifications, and opens the person's pages by itself after about 1.5 seconds.
- **Kept:** a refused login still says "Nope" and shakes, and the new-account page is still called "Sign in". It and the two password pages have the same card and fields.
- **Reduced motion:** no turning and no confetti, the same steps.
- **Where:** `auth-card.tsx`, `auth-forms.tsx`, `NopeButton` in `button.tsx`, `src/theme/auth.css`. The login API also returns the picture address and the number of unread notifications.
- **Checked:** types, lint, 125 tests including the 9 database tests, build, and 49 checks in headless Chrome (desktop, phone, reduced motion, new account). **Not checked:** Safari, Firefox and a real phone.

### Session 25: keeping Supabase awake

*29 Dec 2026.* Asked: "to avoid Supabase suspension set up a cron job on this computer, it should trigger by itself after the system is turned off and rebooted", then a daily Vercel job as backup.

- **Why:** Supabase pauses a free project after a week with too few database requests. Its guide says that a few a day are typically enough, not that they are a guarantee.
- **On this computer:** `scripts/keep-awake.ps1` opens the live site's status page, which reads the database, three times per run. It holds no password or key. The Windows scheduled task "Smart Waste Watch - keep Supabase awake" runs it one minute after logging in to Windows and every 4 hours while the computer is on, and makes up for missed runs.
- **On Vercel:** four jobs in `vercel.json` (`crons`) open the same page once a day each, in the hours from 02:00, 08:00, 14:00 and 20:00 UTC (07:30, 13:30, 19:30 and 01:30 in India). They run whether or not this computer is on. The free plan allows each job one run a day, at any time within its hour. They are listed in Vercel under Settings → Cron Jobs.
- **Look or remove:** run the script with `-Status` or `-Uninstall`. Run `-Install` again if the project folder moves. The log is `%LOCALAPPDATA%\SmartWasteWatch\keep-awake.log`.
- **Limit:** the task cannot run while the computer is off, or before someone logs in. That is what the Vercel jobs are for.
- **Checked:** a scheduled run on this computer read the database 3 times. **Not checked:** a run after a restart, and the first automatic runs on Vercel.

### Session 26: status labels without the pill

*29 Dec 2026.* Asked, with a picture of the "In Progress" label: "change the eyebrow pill into more not look like AI".

- **Before:** a rounded capsule with a soft tint and a coloured dot, the same for every status.
- **Now:** a small line icon and the name in colour: a tray for Submitted, an eye for Under Review, a stamp for Approved, a person with a tick for Assigned, a truck for In Progress, a ringed tick for Completed, a barred circle for Rejected, two sheets for Duplicate, a turning arrow for Reopened.
- **Where:** `StatusChip` in `src/components/ui.tsx`, so every list, report and timeline changed together. The example card on the start page uses it too; its own peach pill (`.ticket-badge`) is gone.
- **Checked:** types, lint, 125 tests including the 9 database tests, build, and the start, admin, citizen and worker pages in headless Chrome at desktop and phone size (text 7.4:1 or better, icons 5:1 or better). **Not checked:** Rejected and Reopened on a page, because the test data has none.
- **Known:** the longer names shorten the reference number on a 390 px phone, see [Known limitations](#3-known-limitations).

### Session 27: the top bar hides while scrolling

*29 Dec 2026.* Asked, with a screen recording: "when you scroll up: hide the nav bar on top or blend the floating cards in the back of the nav bar". Cards were cut off in a hard line at the bar's lower edge. Both were done.

- **Hides:** the bar slides away while the reader moves down a page and comes back after a small move up, at the top of the page and on every new page. It stays while the menu or the notifications are open, and when it is reached with the keyboard. With reduced motion it hides without sliding.
- **Blends:** the line under the bar is gone. Its glass runs on for 28 px and thins out, so that cards melt into it.
- **Admin on a computer:** the side links move up into the free space and back.
- **Where:** `src/components/top-bar.tsx` (moved out of `app-shell.tsx`) and `.top-bar` in `src/theme/glass.css`.
- **Checked:** types, lint, 125 tests including the 9 database tests, build, and 45 checks with real scrolling in headless Chrome (start, citizen and admin pages, desktop, phone, reduced motion). **Not checked:** Safari, Firefox and a real phone.
- **Noticed:** the recording shows the light admin design that was replaced on 28 Dec at 23:54 (`ba5fb5e`), so it was made on an older Vercel address or in a tab left open since then.

### Session 28: PageSpeed 100

*29 Dec 2026.* Asked: "PageSpeed Insights score 100 in all core areas". Accessibility, Best Practices and SEO already were. Performance was 70 on phones and 90 on computers for the start page, 95 for log-in and 93 for privacy.

- **Cause:** the first drawing of the page. The sunlight (a computed gradient under a mask) and the street map on the example card took about 0.2 s each, and leaves, glass and light all moved while the page was still loading.
- **Pictures instead of drawing:** `scripts/draw-art.mjs` makes `light-tall`, `light-wide` and `ward-map` in `public/art`. They look the same. Run it again to change them.
- **First page of a visit:** its contents are there at once, without an entrance. Two seconds after loading, the leaves, the light and the pollen start one after another (`canopy-motion.tsx`). Entrances play on every page after that.
- **Smaller:** 96 and 160 px logo files, the leaf and the map announced early, and `robots.txt` added, because the check for it once timed out.
- **Result:** with phone settings and no graphics chip, the start page (twice), log-in and privacy all scored 100/100/100/100 on the live site. All live runs together gave 97–100 for Performance.
- **How it was measured:** Lighthouse on this computer. Google's own service could not be used: its free daily quota was used up and its website refuses automated browsers. Scores move by a few points between runs. With a graphics chip in battery saving, the same pages scored 68 to 87, because the first drawing waits for the chip. Compare runs only under the same conditions.
- **Checked:** types, lint, 125 tests including the 9 database tests, build, old and new start page side by side, and the order in which things start moving. **Not checked:** scores of the pages behind the log-in.

### Session 29: one notification entry per report

*29 Dec 2026.* Asked, with two pictures: "make the information for one report as one" and "fix the padding of the bar". Then: "update the history with current progress", and "rewrite this more organized and ordered".

- **Notifications:** everything about one report is one entry: its number once, the newest message in bold while unread, and up to four earlier ones under it with their times. Opening an entry marks all of it as read; the bin clears all of it. Messages about no report stay on their own.
- **The count on the bell** is the number of entries with something unread, not of messages. The greeting after logging in uses the same number.
- **Bottom bar on phones:** the circle was 8 px from the top edge and the labels sat close to the bottom one. Now there are 11 px above the circle and 11 px below the label, and pages leave 8 px more room for the bar.
- **Where:** `src/lib/client/notification-groups.ts`, `notification-bell.tsx`, `unreadCount` in `notification-service.ts`, `TabBar` in `shell-client.tsx`.
- **This file:** put in a new order, with the current state and open work first, an overview of all sessions, and the same layout for every entry.
- **Checked:** types, lint, 128 tests (3 new), build, and 13 checks in headless Chrome at desktop and phone size on a local database. **Not checked:** a real phone and Safari.

### Session 30: liquid glass cards

*30 Dec 2026.* Asked, with a video of a glass interface: "make the cards look like this. liquid glass".

- **Before:** flat, strongly blurred panes with a thin line around them. The frosted admin cards of session 21 are replaced too.
- **Now:** clear slabs with a thick, rounded rim. The leaves can be seen through the middle and bend at the rim, and light catches the top left and bottom right corners.
- **How:** the bend is worked out from the refraction of real glass (index 1.5) and drawn once per card size, in a worker beside the page. Until it is ready, and in browsers too old for it, a card has a plain rim.
- **Exceptions:** rows in lists and cards taller than 1600 px have the lit rim but do not bend. Tables have a slimmer rim, so that its light stays off the headings. Pop-ups (notifications, messages) stay solid.
- **Speed:** 60 frames a second while scrolling the admin overview and the citizen page, as before. With a full-size bend picture it was 34 on the admin overview, so the picture is half size.
- **Where:** `src/lib/client/lens.ts`, `lens-worker.ts`, `src/components/liquid-glass.tsx`, `src/theme/gradients.css`.
- **Checked:** types, lint, 132 tests (4 new), build, 14 checks in headless Chrome (page changes, resizing, log-in, wide tables, the version for Safari), text contrast on 12 pages at desktop and phone size, also with less transparency. PageSpeed on this computer without a graphics chip: 94 and 97 for the start page and 97 for log-in; the live site before this change scored 89 in the same round. **Not checked:** Safari, Firefox and a real phone.

### Session 31: interactive maps

*30 Dec 2026.* Asked, with a written specification: a professional interactive map with MapLibre GL JS, OpenFreeMap and OpenStreetMap, with search, directions, map styles and full screen.

- **Every map is new:** MapLibre replaces Leaflet. Buttons for zoom, own location, all locations, style (Streets, Light, Dark; remembered) and full screen, which on iPhones fills the window instead.
- **Search:** suggestions while typing, by mouse, touch or keyboard, in the report form too. Results near the shown area come first.
- **Directions:** by car, bicycle or on foot, from the phone's location or any place, with distance, time and a line on the map.
- **Reports on the map:** a tap on a marker opens a card with status, category and address: a panel at the side on wide maps, a sheet from below on narrow ones. Hotspots look as before.
- **New for workers:** a "Map" page with their open tasks, and directions on the task page.
- **New for admins:** "Correct the location" on a report (the ward is set again and the move is in the audit log), and ward centres chosen on a map. Half a pair of coordinates, or one that is not on Earth, is refused.
- **Privacy:** searches and directions go through the site's own server, for signed-in people only, so the services do not learn who asks. The map itself is fetched by the browser. The privacy notice says so.
- **Packages:** `maplibre-gl` added; `leaflet`, `react-leaflet` and `@types/leaflet` removed. No new database tables.
- **Where:** `src/components/map/`, `src/theme/map.css`, `src/lib/services/geo-service.ts`, `src/app/api/v1/geo/`, `scripts/copy-map-worker.mjs`.
- **Checked:** types, lint, 146 tests (14 new), build, and 37 checks in headless Chrome at desktop and phone size with the real map services: search, own location allowed and refused, routes, styles, full screen, moving pins, and messages when a service fails. **Not checked:** the live site, a real phone, Safari and Firefox.

### Session 32: new typography

*30 Dec 2026.* Asked, with a table of fonts, sizes and weights for phones (written for a restaurant app): "use this typography in our" app.

- **Fonts:** Plus Jakarta Sans for titles and names, DM Sans for everything else, Bebas Neue for the start page's headline only. They replace Manrope and Inter.
- **Sizes on phones:** headline 40 px; report number and sign-in titles 32; page titles 28; logo 22; section headings 20; name on a card 20; small card titles 18; names in lists and on the map 16; text and fields 16; buttons 14 to 16; labels and supporting text 14; notes and badges 12 to 13; tab bar 11.2.
- **From restaurants to reports:** the "restaurant page" is the report page. The "restaurant name on a card" is the kind of waste, so "My reports" and "My tasks" now show it large, with the ward on a line of its own.
- **Wider screens:** the same sizes, except a larger headline (60 and 76 px), section headings of 22 px and fields of 15 px.
- **Also better:** fields are 16 px on phones, so iPhones should no longer zoom in on them, and reference numbers in "My reports" fit on a 390 px phone.
- **Smallest phones:** below 375 px the logo is 18 px, and the report number shrinks to fit the width.
- **Where:** `src/theme/type.css` lists all sizes; the fonts are loaded in `src/app/layout.tsx` and `src/app/page.tsx`.
- **Checked:** types, lint, 146 tests, build, 18 pages at 360, 390 and 1360 px (sizes measured, nothing wider than the screen), the 14 checks of session 30 and 29 map checks. PageSpeed on this computer: 97 and 98 for the start page, 97 for log-in, 100 for the rest. **Not checked:** a real phone, Safari and Firefox.

### Session 33: green map

*30 Dec 2026.* Asked: "change the map color to green".

- **Now:** every map opens in green: light green land, darker parks and woods, green-blue water and yellow-green main roads. Icons such as hospitals keep their colours. The directions line is a darker green, so that it stands out.
- **Choice:** "Green" is the first style in the map's style button. Streets, Light and Dark are still there. A style chosen earlier is forgotten once, so that everyone sees the green map first.
- **How:** it is the free Streets style of OpenFreeMap, recoloured in the browser (`inGreen` in `src/components/map/styles.ts`).
- **Checked:** types, lint, 148 tests (2 new), build, and 30 map checks in headless Chrome at desktop and phone size. **Not checked:** a real phone, Safari and Firefox.

### Session 34: larger text on phones

*30 Dec 2026.* Asked: "on mobile the text and font are too small".

- **Now:** below 640 px all text is about an eighth larger than in session 32: body text 18 px (was 16), supporting text and labels 16 (was 14), small notes 15 (was 13), badges 14 (was 12), buttons 17 (was 15), page titles 31 (was 28), tab bar 13 (was 11.2), headline about 48 (was 40). Computers and tablets are unchanged.
- **How:** every size has a name in `src/theme/type.css`, and phones have their own scale there. To change the size on phones, change it in that one place.
- **Made to fit:** in "My reports" and "My tasks" the number and the status each have a line, so the number is never cut off, and an address may use two lines. The logo is always on two lines on phones, and date and choice fields stay at 16 px.
- **Known:** on a 360 px phone, long names on a card can still be shortened, and the three ward buttons take two rows.
- **Checked:** types, lint, 148 tests, build, 18 pages at 360, 390 and 1360 px, the 14 checks of session 30 and 30 map checks. PageSpeed on this computer: 98 for the start and log-in pages, 100 for the rest. **Not checked:** a real phone, Safari and Firefox.

### Session 35: a typeface like Batica Sans

*30 Dec 2026.* Asked, with a picture of the typeface Batica Sans: "use this font".

- **Not Batica Sans itself:** it is a paid typeface by Yukita Creative. The free download is for personal use only, and a website and a public repository would hand the file on to everyone.
- **Instead:** Parkinsans, a free typeface with the same marks: a round one-storey "a", a "y" like a "u" with a tail, wide and bold. It was chosen by comparing the picture with the bold sans-serifs on Google Fonts.
- **Where it is used:** headline, titles, names, big numbers, logo and buttons, in place of Plus Jakarta Sans and Bebas Neue. Text that is read, and small buttons, stay in DM Sans.
- **Sizes:** as in session 34, except the start page headline: about 39 px on phones (was 48) and 58 on computers (was 76), because the letters are much wider.
- **With a web licence for Batica Sans:** put its files in `src/app/fonts` and load them in `src/app/layout.tsx` under the same name (`--font-titles`). Nothing else has to change, but check that the wider or narrower letters still fit.
- **Checked:** types, lint, 148 tests, build, 18 pages at 360 and 390 px, the same pages at 1360 px before three last small-phone fixes, 30 map checks and the 14 checks of session 30 (one, the version for Safari, failed once with five browsers running and passed three times by itself). PageSpeed on this computer: 95 for the start page, 97 for log-in, 100 for the rest. **Not checked:** a real phone, Safari and Firefox.

### Session 36: full check-up

*31 Dec 2026.* Asked: "full check up".

- **Fixed, duplicates:** a report could be rejected while other reports were marked as duplicates of it, so nobody would have cleaned any of them. It is now refused, with the number of the report to put back under review first.
- **Fixed, maps on phones:** the scale in the corner was 10 px, now 12 like the map credits.
- **Fixed, lint:** it also read the copied MapLibre file in `public/maplibre` and showed over 1000 warnings. That file is left out now.
- **Fixed, packages:** `minimatch`, used only by lint, had a known weakness and was updated. The 4 warnings about Prisma's command-line tool remain.
- **Live site:** public pages open, the status page reports database and photos as working, and pages behind the log-in send visitors to it. The keep-awake task has run on 29, 30 and 31 Dec.
- **Where:** `reviewReport` in `src/lib/services/report-service.ts`, `src/theme/map.css`, `eslint.config.mjs`.
- **Checked:** types, lint, 149 tests (1 new), build, 119 checks of the whole workflow through the API (access by role, damaged photos, two people saving at once, exports, maps), 23 pages at 360, 390 and 1360 px, and three maps drawn in headless Chrome. **Not checked:** signing in on the live site, reset emails, PageSpeed, a real phone, Safari and Firefox.

### Session 37: liquid glass tab bar

*31 Dec 2026.* Asked, with a picture of the phone tab bar: "fix the padding of the bar", and make it look like liquid glass.

- **Spacing:** every tab had the same width, so long labels nearly touched and short ones floated. A tab is now as wide as its label plus an equal share of the rest, so all gaps between labels are the same. The bar is 68 px high (was 82) and lines up with the cards.
- **Glass:** the bar is a slab like the cards, with a lit rim that bends what is behind it. The pale disc is now the glass droplet of the desktop menu; it sits 6 px from the edge and stretches as it slides.
- **Clear:** asked afterwards for clear glass, so the page now shows through the bar. It lowers the contrast of what is behind it, which pulls bright photos and buttons down and leaves the leaves as they are.
- **Easy to read:** with pure white behind it the labels keep a contrast of 4.6:1 or better, except a chosen "Profile" (4.1:1).
- **Where:** `TabBar` in `src/components/shell-client.tsx`, `glass-bar` and `.glass-tabs` in `src/theme/glass.css`, `--bar-*` in `src/theme/gradients.css`, `src/components/liquid-glass.tsx`.
- **Checked:** types, lint, 137 tests (the 12 database tests were skipped), build, and the bar on a temporary page in headless Chrome at 320, 360, 390 and 500 px for all three roles, also without the lens, as in Safari. **Not checked:** the bar on the signed-in pages, a real phone, Safari and Firefox.
- **Outage the same morning:** the live site could not reach the database after the first push. `DATABASE_URL` in Vercel held a wrong password, and a deploy uses the settings saved at that moment. This session and session 36 were undone while the cause was looked for; the old code failed as well. The address was corrected in Vercel, the site redeployed, and both sessions brought back.
- **Remember:** `/api/v1/health` says whether the live site reaches the database and photos. Look at it after every push.

### Session 38: night city theme

*31 Dec 2026.* Asked, with a picture of all pages in a dark theme: "try this theme".

- **Background:** Kochi's waterfront at night instead of the leaf canopy: lit towers, palms, Chinese fishing nets and their reflections in the water, with a ribbon of green light at the bottom right. Two smaller leaves stay in the corners. The pictures are original, drawn by `scripts/draw-city.mjs`. City and ribbon together are 52 KB on phones (the old pair was 34) and 81 KB on computers (was 47).
- **Colours:** near-black with a blue-green tint for the glass, bright lime for buttons, links and the main bar in charts, dark text on the buttons, darker fields.
- **Not changed:** layout, texts, typefaces, the green maps, the logo and the status colours. The picture shows a side menu for citizens and workers and "Login with Google", which this site does not have.
- **Where:** `src/theme/colors.css`, `gradients.css`, `glass.css`, `map.css`, `auth.css` and `motion.css`, `src/components/canopy.tsx`.
- **To go back:** undo this session's commit. The leaf pictures come back with it.
- **Checked:** types, lint, 149 tests, build, and 27 page views at 1360 and 390 px in headless Chrome on a test database on this computer, with nothing wider than the screen. The contrast of 935 pieces of text was measured on those views: all reach 4.5:1 (large text 3:1), except four lines that were partly under the floating tab bar. **Not checked:** PageSpeed, a real phone, Safari and Firefox.

### Session 39: raised soft cards, buttons and tab bar

*31 Dec 2026.* Asked, with a picture of a light music player whose parts stand softly out of the page: use it for all floating cards, buttons and the tab bar. Chosen colours: dark, over the night city.

- **Raised:** cards, tiles, buttons, map controls and the phone tab bar are one solid blue-green material, with light at the top left and a dark shadow at the bottom right. The profile picture and the largest button of a page sit in a raised ring.
- **Sunk in:** fields, bars in charts, the chosen tab on phones, chosen options and any button while it is pressed. In the desktop menus and filter tabs it is the other way round: the channel is sunk and the chosen link is raised.
- **Chosen links** are also lime now. Card corners are 20 px (were 24).
- **Gone:** the clear glass, its blur and the bent light at the rims (sessions 15, 18, 30 and 37), with their code and 4 tests. Only the header is still see-through.
- **Not changed:** background, lime main buttons, layout, texts and typefaces.
- **Where:** `--clay-face`, `--up`, `--up-sm` and `--down` in `src/theme/gradients.css`; `card`, `glass`, `knob`, `knob-on`, `groove`, `ring-up` and `glass-bar` in `src/theme/glass.css`.
- **To go back:** undo commit `c72fedf`.
- **Checked:** types, lint, 145 tests, build, and 27 page views at 1360 and 390 px in headless Chrome on a test database on this computer. The contrast of 935 pieces of text was measured: all reach 4.5:1 (large text 3:1). Also a chosen option, a pressed button, open notifications, and two pages at 320 px. **Not checked:** PageSpeed, a real phone, Safari and Firefox.

### Session 40: motion for the raised surfaces

*31 Dec 2026.* Asked: "add same animetion", read as: add some animation to the new style.

- **Pressing:** buttons, tiles, round header buttons, options and list rows sink in at once and spring back when let go. The icon of a pressed tab shrinks and springs back too.
- **Opening a page:** cards grow their shadow as they arrive. Number tiles start level with their card and stand up one after another, then their icons pop in.
- **Light:** it runs once round the ring of the profile picture, and crosses the largest button of a page about every 6 seconds.
- **With a mouse:** buttons and number tiles that are links rise a little under the pointer.
- **Not shown:** the first page of a visit still opens without entrances, so that it loads fast. People who ask for reduced motion get none of this.
- **Where:** `--spring` and `--press` in `src/theme/shape.css`, `src/theme/motion.css`, `src/theme/glass.css`.
- **To go back:** undo commit `41faf20`.
- **Checked:** types, lint, 145 tests, build, and 27 page views in headless Chrome (919 pieces of text measured, all readable). Frames of the entrances, five kinds of press measured, no motion with reduced motion on. Page changes with the processor slowed 4× were about as smooth with the new motion as without, but this computer's test browser is slow at drawing. **Not checked:** smoothness on a real phone, PageSpeed, Safari and Firefox.
