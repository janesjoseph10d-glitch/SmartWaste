# Smart Waste Watch — work history

A record of how this project was built with Claude Code, what each session did, and where things stand.
Source requirements: `D:\Project\Smart_Waste_Watch_SRS_and_Build_Prompt.pdf`.

## Status at a glance (29 Dec 2026)

| Item | State |
| --- | --- |
| Citizen, worker and admin portals | Built and tested in a browser |
| REST API (`/api/v1`) | Built; every route re-checks role and ownership |
| Database | PostgreSQL on Supabase (Ireland region) through Prisma, one migration, row level security on all tables. When it was set up on 28 Dec it held 10 sample wards, 4 categories, 6 settings and one admin account, with no reports or workers. The old SQLite file is kept as a backup only |
| Tests | 118 unit tests and 10 database tests passing (29 Dec, session 29). The database tests need `TEST_DATABASE_URL`, a seeded database on this computer |
| Workflow test on Supabase (sessions 12 and 13) | 36 of 36 checks passing on 28 Dec: sign-in, submit, search, approve, assign, start, complete, reopen, hotspots, 15 pages and data API access |
| Full test on PostgreSQL (session 13) | On a local PostgreSQL database, 28 Dec: 171 of 171 API, access and page checks, 73 of 73 PostgreSQL checks, 48 button and 28 sign-in checks in a browser, and 29 screens at phone, tablet and desktop size with no overflow, contrast or console problems |
| Speed | Better since session 13, still limited by the distance to the database: most pages 1–4 s, report pages 2–3.5 s (were 9–11 s), assigning a worker about 5 s (was 9 s), measured in development mode |
| Live site | https://smart-waste-wine.vercel.app, on Vercel, updated by every push to `master`. Pages, registration and sign-in work, also on an Android phone (session 15). Photo uploads work since the storage key was added in Vercel on 28 Dec. **Reset emails still need the `SMTP_*` settings there** |
| PageSpeed (session 28) | Start, log-in and privacy pages on the live site: 97–100 for Performance, 100 for Accessibility, Best Practices and SEO, measured with Lighthouse on this computer. Not yet confirmed on Google's own site |
| Keeping Supabase awake (session 25) | A scheduled task on this computer and four daily jobs on Vercel read the database, so that the free project is not paused. Not a guarantee: only the paid plan is never paused |
| Phone flow (sessions 3–4) | GPS, in-app camera and report submission work over https (Cloudflare tunnel); location button checked with a simulated GPS fix |
| Motion | Moving leaves and pollen behind the glass, an opening animation, light that follows the pointer, a stretching header, scroll reveals, map pin drop, progress steps and more in `src/theme/motion.css`; off for reduced motion (sessions 7, 11 and 15). The top bar hides while scrolling down (session 27). The first page of a visit is still until it has loaded (session 28) |
| Visual design | Clear glass over a dark leaf canopy on every page (session 15; admin pages since session 18, with frosted cards since session 21). A framed-glass version was tried and taken back in session 19. Log-in card that turns over to greet (session 24), status labels with icons instead of pills (session 26). Floating tab bar, Manrope + Inter (session 6); 8/16/24 px spacing scale (session 9) |
| Lint / type-check | 0 errors (1 intentional lint warning) / clean |
| Production build | Passing on 29 Dec (session 29) |
| Git | All work pushed to GitHub on 29 Dec, `master` branch: https://github.com/janesjoseph10d-glitch/SmartWaste (public) |

## Timeline

### Session 1 — 15 Dec 2026: foundation and API

Asked: "read the SRS and create a webapp using next.js".

- Set up Next.js 16.5.1 (App Router, Turbopack), Tailwind CSS 4, Prisma 6.19 with SQLite so it runs on Windows with no database server. MySQL is a provider switch away.
- Database schema following SRS §7: users, wards, waste categories, reports, report images, AI predictions, tasks, status history, notifications, hotspot runs and clusters, audit log, app settings.
- Authentication: bcrypt password hashing, signed HttpOnly session cookie (jose), role-based access control, password reset tokens, login rate limiting.
- Services: report workflow and status-transition rules, duplicate detection, notifications, analytics, DBSCAN and K-Means hotspot clustering (haversine distance), CSV and PDF exports, audit logging.
- AI adapter: a clearly labelled demo colour-heuristic classifier, a remote-model adapter and a disabled mode. AI failure never blocks report submission.
- Private image storage: magic-byte type check, size and dimension limits, re-encoding that strips EXIF/GPS, files served only through an authorised route.
- The full `/api/v1` endpoint list from SRS §6.2, a request proxy (login redirects, cross-site request blocking), migration and seed.
- Started the UI: global styles, app shell, landing page, privacy notice, login/register/forgot/reset pages, map components.
- The session ended on a connection error while starting the citizen report form.

### Session 2 — 16 Dec 2026 (morning): finishing the app

Asked: "restore the last chat", then "continue".

- **Citizen portal:** dashboard, "My reports" with search and status filter, report form (1–3 photos from camera or gallery, GPS with map-pin fallback, category including "Not sure", size estimate, upload progress bar, reference-number confirmation), and a report page with photos, map and timeline.
- **Worker portal:** task list (to do / completed / all, overdue flagged) and a task page: start task, add notes, complete with an after-cleanup photo.
- **Admin portal:** overview, reports table with filters and CSV export, report page (review, assign/reassign, reopen, edit details, AI correction and re-run, possible duplicates), map with hotspot runs, ward analytics with CSV/PDF export, users, wards and categories, configuration, audit log.
- **Shared:** notifications and profile with password change.
- Fixed earlier code: Tailwind v4 `@apply` of custom classes broke the production build (moved to `@utility`), two type errors, references to a missing `docs/AI.md`.
- Added Vitest config and 25 unit tests (status rules, geo and clustering, validation), and a real README.
- End-to-end API check: submit → approve → assign → start → complete with photo, with a notification to the citizen at each step.

### Session 2 — 16 Dec 2026 (afternoon): design pass and QA

Asked: use /caveman, /unslop and /impeccable for professional, highly responsive UI, and act as QA to find and fix functional bugs.

**Design direction** (a refinement, keeping the teal brand and every feature):

- Product: Kochi residents report street waste with a photo and a pin; staff review, assign and close it with an after-cleanup photo.
- Character: civic, exact, steady.
- World: ward maps and field crews. Graphite neutrals with a faint green cast; deep teal as the only accent.
- Moments: the example report on the landing page; the reports-per-day chart on the admin overview.
- Signature: the reference number shown as a small mono "ticket" with a map pin.

**Visual changes**

- Replaced every emoji or symbol used as an icon with lucide line icons; priority shows as a three-bar meter.
- Removed the uppercase kicker and uppercase tracked labels; headings moved from bold to semibold; removed a greeting headline, exclamation marks and trailing full stops; priorities read "Low" instead of `LOW`.
- Charts: the trend chart is the single coloured chart with the busiest day highlighted; ranked lists use neutral bars with only the top row in teal; numbers use tabular figures.
- Landing page: left-aligned headline, with the half-empty hero card replaced by an example report drawn in code (map fragment, pin, timeline).
- New tokens in `globals.css`: neutral ramp, three text roles, one accent, consistent radii, one easing curve, a single page-entry fade that respects reduced motion.

**Responsive changes**

- Citizens and workers get a fixed bottom tab bar on phones; admins get a slide-in menu below laptop width.
- Admin reports become a card list on phones; filters use a two-column grid on phones.
- Worker actions (start / complete) come first on phones.
- The trend chart scrolls inside its card on phones so labels stay readable; chart grids are constrained so they cannot widen the page.
- Header items are trimmed at tablet width to stop overflow at 768 px.

**Functional bugs found and fixed**

| # | Bug | Fix |
| --- | --- | --- |
| 1 | Login ignored `?next=/notifications` and `?next=/profile` | Allowed shared account pages as return targets |
| 2 | Review panel kept a decision that was no longer allowed after "Mark under review", so the next submit failed | Panel resets when the report status changes |
| 3 | Workers saw "Submitted by You" for the citizen's step | Actor label depends on who is viewing ("Citizen" for staff) |
| 4 | Assignment accepted a due date in the past | Server rejects it; the date picker starts at today |
| 5 | Overview tiles counted status groups but linked to a single status | Filters accept a comma-separated status group; tiles link to exactly what they count |
| 6 | Reassigned and cancelled tasks showed raw status codes | Added labels |
| 7 | AI panel listed empty rows such as "Error: Not given" | Empty optional rows hidden |

**How QA was done**

- A headless-Chrome script drove the real forms as each role: registration (with validation), report submission with GPS and photo, search, access-isolation checks, invalid upload, profile and password change, admin review/approve/assign/edit/reopen, worker start/note/complete (including "photo required"), notifications, user/ward/category creation, settings, hotspot run, status filters, audit log, logout, wrong password and `?next=` handling.
- A second script loaded every page for every role at four widths and reported console errors, failed requests and horizontal overflow.
- Password reset (single-use tokens) and cross-site request blocking were checked against the API.
- The QA scripts live in the session scratchpad, not in this repository.

### Session 3 — 21 Dec 2026: workflow QA, green redesign, mobile access

Asked: run the app and find the admin login; "act as a QA and find all functional and workflow-affecting bugs and fix them"; restyle the UI after `image.png` without changing content or functions; fix location, padding and add a pop-up on mobile; make a shareable link.

**Workflow bugs found and fixed**

A scripted API test drove the full lifecycle as citizen, admin and two workers (submit → approve → assign → start → reassign mid-task → complete → reopen → reassign; reject → back to review → duplicate; invalid input and permission checks). It failed 7 of 30 steps before the fixes and passes 30 of 30 after.

| # | Bug | Fix |
| --- | --- | --- |
| 8 | Admin "Edit details" kept the old priority after approving or assigning with a new one, so saving any edit put the old priority back (the AI correction form had the same issue) | Forms reset whenever the report changes |
| 9 | Editing a report whose ward or category had been deactivated silently cleared it | The current value stays selectable, marked "(inactive)" |
| 10 | After a report was reopened, the worker's completed task vanished from their "Completed" tab and its page said "reassigned" | Completed tasks stay in the worker's history with a "reopened" notice |
| 11 | A worker who had a task reassigned away could still see the new worker's task and notes | Workers see only their own tasks |
| 12 | Sending a rejected/duplicate report back to review kept the old rejection reason | The reason is cleared |
| 13 | On the report form, adding a second or third photo broke the earlier previews | Preview images are released only when removed or on leaving the page |
| 14 | An unknown ward or category id in a report edit, profile update or user create/edit caused a 500 error | Checked first; returns a 400 with a field message |

**Redesign (content and functions unchanged)**

- Leaf-green palette (`#138a3e`), Nunito font, borderless white cards with soft shadows, soft grey inputs, bold rounded buttons.
- Green header band with rounded bottom corners and a "Hello, *name*" greeting with an initials avatar; round notification and sign-out buttons.
- Phone tab bar with rounded top corners and a raised round "Report waste" button in the centre.
- Status shown as tinted pills; worker task tabs, admin role tabs and review choices as pill controls.
- Sign-in screens: green band with the logo and the form card rising over it. Landing, privacy and admin pages use the green header; the admin sidebar highlights the active section in solid green.

**Mobile fixes**

- **Current location:** phone browsers only allow location on https, and the Wi-Fi link was plain http. Added `npm run dev:mobile` (https with a self-signed certificate in `certificates/`, gitignored), clearer location error messages, and a fallback to a quicker network fix when precise GPS times out.
- **Spacing:** full-width Filter/Clear and "Report waste" buttons on phones, a narrower label column in report details, tighter page spacing, room for phone notches and home bars, and the dev-only "N" badge hidden.
- **Pop-up:** after submitting a report, a "Report submitted successfully" notification with the reference number slides in from the top and closes after about 7 seconds.

**Sharing**

- `next.config.ts` `allowedDevOrigins` lists the Wi-Fi address and the tunnel domains, so the dev server can be opened through them.
- Wi-Fi link: `https://<PC Wi-Fi address>:3000` with `npm run dev:mobile` (one-time certificate warning on the phone).
- Public link: a Pinggy SSH tunnel (`ssh -p 443 -R0:localhost:3000 a.pinggy.io x:localServerTls:localhost`). It gives a valid https address that works on any network; the free plan expires after 60 minutes and shows an "Enter site" notice first. localhost.run was tried first but its free tier was too throttled to load the app.

### Session 4 — 22 Dec 2026: brand system, in-app camera, live updates

Asked: run the app and share it; remove the home-page header; an in-app camera like a phone camera; fix "Use my current location"; a new logo; apply a supplied colour and type system; fix padding and add motion; tidy "What kind of waste?"; remove all demo reports; fix new reports not reaching the admin.

**Branding and design system**

- New logo from `D:\Project\image copy 2.png`: trimmed and exported as `public/logo.png`, `favicon.png`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png` and a maskable icon; the web manifest and page metadata point to them. The old `public/icon.svg` is unused but kept.
- Supplied palette applied as tokens in `globals.css`: primary deep emerald `#064E3B`, secondary teal `#0F766E`, accent lime `#84CC16`, eco green `#10B981`, slate neutrals (`#F8FAFC` background, `#1E293B` text, `#E2E8F0` borders).
- Two deliberate deviations: success *text* uses `#047857` because `#10B981` fails contrast on white (kept for fills); teal is exposed as `teal` rather than renaming the existing `secondary` token, which the code uses for grey secondary text.
- Fonts: Plus Jakarta Sans for headings (600–800) and Inter for body, replacing Nunito. Page titles 32 px/800 (26 px on phones), card headings 18 px/600, buttons 14 px/600, labels 13 px/500.
- Cards 16 px radius with a soft emerald shadow and hairline border; buttons and inputs 10 px radius; teal focus ring. Header band runs teal → emerald. Lime is used only for highlights: unread badge, active-tab marker, text selection.
- Hard-coded old greens replaced across components (status pills, alerts, map clusters, landing illustration, theme colour).

**Layout and motion**

- Removed the "Your reports" header block from the citizen home page (the tab bar and "My reports" still offer "Report waste").
- Report and worker task lists became separate cards; reference number and status share one line so every card has the same shape; date shown before the address so the address is what truncates on phones.
- Phone filters on "My reports": search with an icon, status and Filter on one row.
- Stat tiles: even heights and consistent padding.
- Motion (all off under reduced-motion): lists and tiles cascade in (`.stagger`), clickable cards lift on hover and press on tap (`.lift`), stat numbers count up (`components/count-up.tsx`), chart bars grow in, the lime tab marker slides in.
- "What kind of waste?": icon per category (matched on name, so new categories get one), two columns on phones too, "Not sure" full width, clearer selected state with a tick.

**Features**

- **In-app camera** (`components/camera-capture.tsx`): full-screen live preview with focus corners, zoom pills (hardware zoom where supported, otherwise digital crop), shutter, last-shot thumbnail, front/back flip and torch where available. Used by the citizen report form (up to 3 shots in a row) and the worker completion photo. Falls back to the phone's own camera app on plain-http links or if camera permission is refused.
- **Live updates** (`LiveRefresh` in `components/shell-client.tsx`): every signed-in page re-fetches its server data every 15 seconds while visible and when the tab regains focus; pauses while a form field has focus and keeps typed input.
- **Admin notifications:** submitting a report now also notifies every active admin ("New report … is waiting for review").

**Bugs found and fixed**

| # | Bug | Fix |
| --- | --- | --- |
| 15 | "Use my current location" stayed disabled for up to ~32 s (or for ever if the permission prompt was ignored) while the on-load GPS request ran | Button always enabled; each click starts a new request and stale ones are ignored; timeouts cut to 8 s + 10 s; a blocked permission is detected at once |
| 16 | Location errors were hidden once a pin existed, so a failed click looked like nothing happened | Errors always shown, in a help box with the unblock steps for the user's device (computer, Android or iPhone) |
| 17 | New reports never appeared on an admin page that was already open, and admins got no notification | Admin notification on submit plus live page refresh |
| 18 | Long addresses made the phone page wider than the screen | List grids constrained to the screen width |
| 19 | Rapid in-app camera shots could drop photos (stale state) | Photos list read from a synchronously updated ref |

Root cause of the location complaint: once a browser blocks location for a site it never asks again; the user has to allow it in site settings. `localhost` counts as secure, so the link was not the problem there; the Wi-Fi `http://` address cannot use location at all.

**Data clean-up (irreversible, done on request)**

- Deleted the seven unused "QA Cat …" waste categories.
- Deleted all 53 reports with their 69 photos (database rows and files), 30 tasks, 204 status-history rows, 53 AI predictions, 109 report notifications and 11 hotspot runs. Accounts, wards, categories and the audit log were kept.

**How it was checked**

- Headless Edge driven over the Chrome DevTools Protocol (scripts in the session scratchpad): location button with a simulated GPS fix and with permission blocked; phone (390 px) and desktop (1366 px) screenshots of citizen, worker and admin pages before and after the layout work; an open admin page receiving a newly submitted report within 15 s without reload. Test reports created by these checks were deleted afterwards.
- Type-check and lint clean after each change; 27 unit tests pass.

**Sharing**

- Public link through a Cloudflare quick tunnel: `cloudflared tunnel --url http://localhost:3000` (`*.trycloudflare.com` is already in `allowedDevOrigins`). Login, pages and the CSRF origin check work through it. The address changes each time the tunnel restarts.

### Session 5 — 23 Dec 2026: Emerald Ocean Glassmorphism, notifications, profile pictures, loaders

Asked: make a shareable link; one design system combining the green eco reference (`image.png`) with the navy glass reference (`theme.jpg`); notifications as a pop-up with a clear button; the font from `image copy.png`; clear completed reports on the citizen side; profile pictures; a loader on all buttons; the tab bar in the glass style of `image copy 4.png`. The design brief named Kotlin/Compose; this project is a Next.js web app, so it was applied here.

**Design**

- Tokens in `src/app/globals.css` have two scopes with the same names: light (`:root`, `.card`, `.on-light`) and dark (`.panel-dark`, `.panel-brand`, `.brand-band`, `.on-dark`). Components pick up the right text colour from where they sit.
- New: hero panels on the citizen and worker home screens, profile header, AI confidence meter on the admin report page, bottom bar for admins on phones, splash screen in the installed app.
- Deviations for contrast (4.5:1): button gradient ends at `#0A8558`, not `#10B981`; secondary text is `#536A63`, not `#647C75`.
- Heading font: Reef Bold (`src/app/fonts/`, licence note beside it), replacing Plus Jakarta Sans. It has one weight, so body text stays in Inter.
- Phone tab bar: rounded glass pill with a blurred background, light-catching hairline edges and an outlined pill around the current tab (`glass-bar`, `glass-rim` in `globals.css`). It keeps a dark green tint so white labels stay readable over light pages (5.5:1 on plain white).

**Features**

- **Notifications:** a pop-up under the bell with per-item clear, "Clear all" and read-on-tap. The `/notifications` page and the worker "Updates" tab were removed; old links go to the user's home page.
- **Clear completed reports (citizen):** hides them from the citizen's own lists (`reports.citizen_cleared_at`, second migration). Nothing is deleted, staff still see them, and a reopened report returns.
- **Profile pictures:** add, change or remove on the Profile page (`users.avatar_key`, third migration; `POST`/`DELETE /api/v1/auth/avatar`). Cropped to 512 px, metadata stripped, old file deleted, visible to the owner and admins only. Shown in the header and the admin user list; initials are the fallback. The privacy notice mentions it.
- **Loaders:** `src/components/button.tsx` (`Button loading`, `LinkSpinner`, `FilterButton`, `DownloadButton`). Only the pressed button spins, related ones are disabled, and most stay busy until the updated page appears. Use these for any new button that waits on the server.
- Not built: live detection boxes in the camera. Photos are analysed after upload, so there is nothing real to draw.

**How it was checked**

- Built and tried first in an isolated copy with its own sample database, then applied here. The database was backed up before each migration, in the temporary session folder.
- Headless Chrome scripts: all screens at four widths for overflow, contrast and console errors (last run before the tab bar change); the tab bar separately at 390 px for each role and 320 px for a citizen; notification clearing; clear-completed; profile picture upload, replace, remove, bad files and access by other users; about 20 loaders on a slowed connection.
- 27 unit tests pass, type-check clean, lint 0 errors, production build passes in the copy.
- Not checked: a real phone, every admin form's loader, and the notification pop-up refreshing itself when something new arrives.

**Sharing**

- A Cloudflare quick tunnel, as in session 4. The demo passwords, including the admin's, appeared unchanged while the link was public.

### Session 6 — 23 Dec 2026: Soft Emerald Glassmorphism

Asked: a full visual redesign from a written brief (Kotlin/Compose). This project is a Next.js web app, so the design was applied here. The brief's reference screenshot was not in the project folder; the work follows the written spec. No API, database, sign-in or route changes.

- **Theme files** in `src/theme/`, one per file named in the brief: `colors.css` (Color.kt), `type.css` (Type.kt), `shape.css` (Shape.kt), `gradients.css` (Gradient.kt), `glass.css` (GlassComponents.kt), `motion.css`. `globals.css` only imports them. Replaces the navy/ocean palette of session 5.
- **Components:** `card` (GlassCard), `btn-*` (GlassButton), `brand-band` (GlassTopBar), `TabBar` (GlassBottomNavigation), `input` (GlassTextField), `card-solid` (GlassDialog), `StatusChip` (StatusBadge), `StatCard`. Leaf art is in `src/components/leaf-art.tsx`.
- **Canvas:** deep emerald for citizens, workers and sign-in; soft mint for the admin pages.
- **Fonts:** Manrope headings, Inter for the rest. `src/app/fonts/Reef-Bold.ttf` is no longer used.
- **Screens:** sliding emerald disc in the tab bar, My reports grouped by day on a timeline, new success card with an animated tick, framed camera preview, dashed photo area, leaf empty states.
- **Deviations for contrast (4.5:1):** supporting text on emerald is `#D1FAE5`, not `#A7C9B7`; small error text is `#B91C1C`, not `#DC2626`; reading cards are nearly opaque instead of 24-38%; primary buttons on emerald are fresh green with dark text. Blur is used only on the header, tab bar and hero panels, with solid fallbacks.
- **Checked:** headless Chrome on a separate sample database: citizen, worker, admin and public pages, most at 390 and 1366 px and the citizen home also at 320 px, for overflow, contrast and console errors; submitting a report with the in-app camera. Not checked: a real phone, the installed-app splash.

### Session 7 — 23 Dec 2026: spacing and motion

- Spacing: card inset and the gap between cards now come from `--pad` and `--gap` in `src/theme/shape.css` (20/16 px on phones, 16/12 on very small phones, 24/20 from 640 px). Dropdowns have their own arrow, filter fields fill the row on phones, table columns line up with the card inset.
- Tab bar: no spinner. The emerald disc glides to a tab as soon as it is tapped, also between Profile and the other pages. Menu links show a soft tint until the page is ready.
- Motion: pages fade in on every navigation (`PageEnter`), cards rise in on scroll, filter tabs slide (`src/components/pill-tabs.tsx`), the bell swings when there are unread notifications, the notification panel drops in, the hero leaves sway. All off for reduced motion.
- Worker cards say "Overdue · date" so the due date fits on one line.

### Session 8 — 24 Dec 2026: full test and bug fixes

Asked: "run full test and find bugs and errors: fix it all". Tested on a copy of the sample database: 171 API, access and page checks (24 failed before the fixes, none after), a click-through of every role in development mode, and all pages at phone and desktop size.

- Uploads: a report with photos over 10 MB in total was refused (Next.js proxy limit); the limit now follows `MAX_UPLOAD_MB`. Damaged photos get a clear message. A very rough GPS fix no longer blocks a report.
- Privacy and security: citizens no longer see worker names or staff instructions in the timeline. Changing or resetting a password signs out other devices (everyone signs in once after this update). A reset link works once and cancels older ones. Password changes are rate limited. Password forms can no longer put the password in the address bar.
- Dates: days are counted in India time everywhere (`src/lib/dates.ts`); reference numbers showed yesterday's date between midnight and 5:30 am.
- Crashes: impossible dates, huge ids or page numbers, and two people saving the same email or ward code at once no longer give a server error. One wrong filter no longer switches off the others.
- Workflow: two reports cannot be marked as duplicates of each other; reopening a closed report asks for its reason; a stuck AI analysis can be re-run; long date ranges chart the latest 400 days.
- Smaller fixes: a late GPS answer no longer moves a hand-placed pin; a cleared landmark shows as not given; the nearest possible duplicates are always listed; tasks without a due date sort last; the map warning clears when tiles load again.
- Bell: duplicate React keys (from session 7) removed. New "Page not found" and "could not load" pages.
- `tests/regressions.test.ts` added. `npm audit` still lists 4 packages of the Prisma command-line tool; the fix needs Prisma 8, a breaking upgrade.

### Session 9 — 24 Dec 2026: spacing from a reference image

Asked: "change the padding more like this" (`padding.png`). Only spacing changed; colours, layout and features did not.

- One scale: 8 px between related items, 16 px between controls, 24 px between groups. Card inset 16 px (20 px on desktop), list rows and tiles 12 px. Phones under 360 px use slightly smaller values.
- The values live in `src/theme/shape.css` (`--pad`, `--row`, `--gap`).
- Buttons and fields stay 44 px high, taller than in the reference, so they are easy to tap.
- Main pages of every role checked at 320, 390, 768 and 1366 px: no overflow. Unit tests, type-check, lint and build pass.

### Session 10 — 24 Dec 2026: public link

Asked: "make a public link".

- A Cloudflare quick tunnel again, but now to the production build (`npx next start -p 3001`) instead of the development server: faster on phones and no developer tools exposed. Port 3000 stays the development server. Both use the same real database.
- Checked over the internet: home, register and sign-in pages load, a wrong password is refused, and requests from other sites are blocked.
- The address is random and changes each time, so it is not recorded here. It works only while this PC, the server and the tunnel are running. Code changes appear on it only after a rebuild and restart.
- Found: all five sample accounts, including the admin, still use the passwords listed below. Anyone with the link who knows them gets in.

### Session 11 — 27 Dec 2026: sign-in through ngrok, full re-test, motion

Asked: "the sign in page is not working properly", then test everything and fix what is found.

- **Sign-in cause:** the site was opened through an ngrok address, which was not in `allowedDevOrigins`. The development server refused to send its scripts there, so the button only reloaded the page. Register and forgot password were affected too. ngrok addresses are now allowed in `next.config.ts`; any other tunnel service has to be added there as well.
- A sign-in, register or reset form sent before the page's scripts have loaded now shows a message instead of silently reloading (`src/proxy.ts`).
- Settings: a blank box was saved as 0 (the AI confidence threshold); it is now refused.
- Admin forms said "correct the highlighted fields" with nothing highlighted for priority levels, password reset, ward and category rename, and hotspot values. They now give the reason.
- `PATCH /api/v1/admin/users/[id]`: a blank phone number now removes the number.
- "Reports per day" chart hid its newest days on Ward analytics and on phones. It now fits on desktop and opens at the newest days on phones.
- Checked on a separate copy with sample data: see the status table. Three unit tests added. Not checked: a real phone, and signing in by hand through the real ngrok link (an ngrok address was simulated in a desktop browser).

Then asked to check every page and fix everything. All 29 page views were looked at in phone, tablet and desktop widths, and the buttons skipped earlier were pressed.

- Filters: after "Clear filters" or "Reset" the list was right but the boxes kept the old choices. Fixed on all six filter forms.
- Audit log: an address with a repeated filter crashed the page, and a page number past the end showed an empty list. It now uses the first value and shows the last page.
- Reset password: an incomplete or expired link had no way forward; there is now a link to request a new one.
- "Reports per day": when days tie, the latest one is highlighted. "1 reports" is now "1 report". Number labels on the green panels are easier to read, and two cut-off example texts are shorter.
- Sample data (`prisma/seed.ts`) could give a report steps dated in the future. Fixed for the next seed; the database was not touched.
- The "could not load" page and its "Try again" button were tested by breaking a test database, and both work.

Then asked to add some motion (`src/theme/motion.css`; all off for reduced motion):

- Start page: the heading, text and buttons come in one after another, the pin drops on the example map with a ripple, its steps appear in turn, and the lines between "How it works" steps draw on scroll.
- Report progress: dots pop in and steps slide in; the current step pulses while the report is still open.
- Map pins drop into place. Fields and messages that need correcting give a short nudge. Added photos and messages pop in, and a chosen category's icon hops.
- Report photos zoom slightly on hover, the admin Reports and Audit log rows come in one by one, and the plants on the sign-in and success screens sway.
- Checked: every page at three sizes, 48 button checks, 39 unit tests, type-check, lint and production build all pass, and nothing moves with reduced motion on. Not checked: how smooth it feels on a real phone.

### Session 12 — 28 Dec 2026: GitHub and Supabase

Asked: push the project to GitHub, then use Supabase for the database.

**GitHub**

- All the work so far was committed and pushed to a public repository. `.env`, the local database, uploaded photos and certificates are left out.
- GitHub refused the first push because it would have shown a private email address, so commits now use the GitHub no-reply address.

**Database**

- Moved from SQLite to PostgreSQL on Supabase as a fresh start: 10 sample wards, 4 categories, 6 settings and one new admin. The demo and QA accounts and the 7 old reports were not copied; they remain in `prisma/dev.db`, which the app no longer uses.
- One PostgreSQL migration replaces the three SQLite ones. It turns on row level security for every table, so Supabase's public data API cannot read them.
- PostgreSQL searches are case-sensitive by default, so the report address and audit log searches now ignore upper and lower case explicitly.
- Multi-step saves may take up to 30 seconds (the default of 5 was too short for a remote database).
- `db:seed` and `db:reset` refuse to run on a database that is not on this computer (`prisma/assert-local.ts`): they wipe everything and create accounts with publicly known passwords.
- The app uses Supabase's session connection (port 5432): one query took about 230 ms, against 1,140 ms on port 6543.
- Photos are not in Supabase; they stay in `storage/uploads/` on this PC.

**Checked:** 36 workflow, page and access checks against Supabase with temporary accounts, all removed afterwards; 39 unit tests, type-check, lint and production build. Not checked: clicking through in a browser, a phone, and the full set of API checks from session 8.

Earlier sessions describe the SQLite setup used at the time.

### Session 13 — 28 Dec 2026: full check-up after the move to PostgreSQL

Asked: "go for full check up. find bugs and error and fix it."

All the source was read again, and the full test set was run on a throwaway PostgreSQL database on this computer, before and after the fixes. The first run failed 4 of the 171 API checks and 51 of 62 new PostgreSQL checks, many with the same few causes.

**Fixed**

- **Lost connections:** after the database closed its connections (a restart or a network drop), every page failed and kept failing. The app now drops the dead connections and reads again. A real internet drop during testing confirmed it: the save in progress was undone completely and the app carried on without a restart.
- **Two people saving at once:** a report could end up with two current workers, work notes could be lost, and a worker could be deactivated while being given a task. Saves on the same report now wait for each other.
- **Error 500 on unusual input:** ids above 2,147,483,647, text with a NUL character or half an emoji, and dates in year 0. These are now cleaned, ignored or refused with a reason.
- **Search:** `%` and `_` matched everything; they are ordinary characters now.
- **Hidden messages:** on a phone, pressing the button at the bottom of a long form showed its error or "saved" message off the screen. The page now scrolls to it.
- **Speed:** a report loads in one query instead of eleven, other pages ask their questions side by side, and a hotspot run saves all clusters at once.
- **Order:** notifications, charts and lists with equal values now keep a fixed order.

**Checked:** see the status table. Not checked: a real phone, and the browser suites against Supabase itself (they ran on the local database).

### Session 14 — 28 Dec 2026: GitHub, Vercel and Supabase updated

Asked: update everything in Vercel, Supabase and GitHub, and update this file.

- **GitHub:** the session 13 fixes were committed and pushed (`b5cdb8e`).
- **Vercel:** the push was built and deployed without errors. `vercel.json` now runs the app in Dublin, close to the database, instead of the United States. A `vercel-build` script regenerates the database client on every build, so an old cached copy is not used.
- **Supabase:** nothing to change; the database already matches the code.
- **Found on the live site:** pages open, but signing in gives a server error, before and after this update. The site cannot use the database, most likely because the database settings were never added in Vercel.
- **Also open:** Vercel does not keep files and accepts at most about 4.5 MB per upload, so report, cleanup and profile photos cannot be saved there until they go to online storage and are made smaller before sending.

### Session 15 — 28 Dec 2026: sign-in on the live site, leaf and glass redesign

Asked: restyle the map card on the start page from two reference images, fix signing in on the live site, rebuild the background and glass from a six-screen reference with motion, fix the header when the page is pulled down, and fix the plain-looking glass on a phone.

- **Map card on the start page:** first frosted glass, then dark glass with an inset map (`50e2b5d`, `d57941e`).
- **Sign-in on the live site:** the site now says which kind of database problem it has instead of a general server error: settings missing, example settings still in place, address not readable, or wrong password. Special characters typed plainly in the database password are accepted. The live site reported an unreadable address, then a wrong password; once those settings were corrected, signing in worked (`258cbc6`, `e85d02a`, `bec770c`).
- **Redesign:** the public, sign-in, citizen and worker pages are clear glass over a dark leaf canopy, with moving leaves, pollen, an opening animation and light that follows the pointer. The leaf pictures were made for this project. Admin pages stay light mint, because the reference does not show them (`b432396`).
- **Header:** pulling a page down past its top left a gap above the bar. The bar was first fixed in place, which felt stiff; now its top edge stays put and the glass stretches with the pull (`3932bcc`, `e5f5cf1`).
- **Glass on phones:** screenshots from an Android phone showed flat green boxes. Their colours matched the backup style for devices that ask for less transparency. Such devices now keep the blurred glass with a slightly darker tint, and the glass is clearer everywhere (`d9c6b51`).

**Checked:** 63 of 63 unit tests, type-check and production build. The changed screens at phone and desktop size, with "reduce transparency" off and on: no overflow or page errors, and text readable. The header pull in Edge on five pages. Scrolling with the processor slowed down 4×: smooth, apart from a few slower frames on the profile page. One report filed from start to finish on the local test database.

**Not checked:** the last two header and glass fixes on a real phone, and the full API and browser suites from session 13, which have not been repeated since the redesign.

### Session 16 — 28 Dec 2026: hardening in three groups

Asked: carry out the 19 fixes in the prompt file, in three groups, and check the results. Chosen for this: Supabase Storage for photos, SMTP for email, the PostgreSQL database for rate limits.

**1. Deployment**

- **`.env`:** the old SQLite address is gone. The Supabase password still had the square brackets of Supabase's template around it, so command-line tools could not connect; that is corrected.
- **Photos:** stored in a private Supabase Storage bucket, or in `storage/uploads/` when it is not set up. The browser makes photos smaller first, so a whole request stays under Vercel's limit of about 4.5 MB. `npm run storage:copy` moves existing photos.
- **Reset emails:** sent over SMTP. A production server never prints a reset link, whatever the settings say.

**2. Hardening**

- Wrong numbers in the settings fall back to safe defaults. A wrong `pageSize` gives 20 reports.
- Rate limits are counted in the new `rate_limits` table, so all server instances share them. They now cover AI retries, and log-in counts junk requests too. Reset emails are also limited to 5 an hour per address.
- Active tasks come before completed ones. A completion note has at most 500 characters on the server too.
- A report cannot be marked a duplicate of a rejected report, or be part of a chain.
- Smaller fixes: naming a direct Supabase address with digits, earlier camera shots losing their picture, the camera closing timer, and the map pin's tip.

**3. Scale and comfort**

- Open pages ask one small question (`/api/v1/updates`) and reload only when something changed. They wait while a form has unsaved text.
- Uploads stop after a minute without progress, photos without a type are accepted by name, and a worker whose session ended goes to log-in and back.
- One damaged setting no longer resets the others. Exports keep to the chosen ward; the PDF writes Malayalam and shortens long names.
- Hotspots compare only nearby reports, the daily trend is counted in the database, and the Users page is split into pages.
- New indexes, and a rule in the database that a report has one active task at most.
- Keyboard focus stays inside the camera and the admin menu and returns afterwards. "Clear all" asks first. Wrong fields are marked in the admin report forms.

**Checked:** see the status table; also 23 API checks and 19 browser checks on a production build, with a local database and stand-ins for Supabase Storage and the mail server. **Not checked:** the real Supabase bucket and a real mailbox, because their keys are not set yet, and a real phone.

### Session 17 — 28 Dec 2026: logo, sliding glass menu

Asked: publish the new glass logo, icons and splash; make the highlight in the desktop header slide like liquid glass.

- The new logo, app icons and splash are live (`76c8d5c`).
- The main links for citizens and workers sit in a glass channel. One glass droplet slides to the clicked link, stretching on the way (`GlassNav` in `shell-client.tsx`, `.glass-nav` in `glass.css`). It does not slide with reduced motion on. Phones keep their tab bar.

**Checked:** unit tests, type-check, lint and build; in Chrome, every link, a click during a slide, 768 and 1280 pixels, reduced motion and reduced transparency. Not checked: Safari and Firefox.

### Session 18 — 28 Dec 2026: the new design on the admin pages

Asked: "why does this page looks the same as before. apply the changes to all pages admin , worker".

- **Why it looked the same:** the redesign of session 15 left the admin pages light on purpose.
- **Admin pages:** all nine screens and the admin profile now use the leaf canopy and clear glass. Their glass is a little denser, because they hold tables, forms and figures. The light canvas is gone.
- **Sliding glass:** the droplet of the header menu now also slides in the admin side menu, the admin phone menu and the filter tabs (worker tasks, users). The movement lives in `src/lib/client/droplet.ts`.
- **Highlighted buttons:** Start task and Mark completed for workers, Assign for admins, in the style of Report waste.
- **Photos on the live site:** uploads work since `SUPABASE_SERVICE_ROLE_KEY` was added in Vercel. One key is enough; the address is worked out from the database settings.
- **Checked** in headless Chrome on a local database: every admin page and three worker pages at desktop and phone size, phones also with reduced transparency. Text contrast is 4.5:1 or better, nothing overflows, and with reduced motion nothing slides. Not checked: Safari, Firefox and a real phone.

### Session 19 — 29 Dec 2026: framed glass, tried and taken back

Asked: "make it all glass morphism. do that for all pages", then "match this photo on all pages" with three reference pictures, and after seeing it live: "go back. don't change any thing".

- **Tried (`fc618a3`):** every page in one large pane of frosted glass with leaves around it, lighter cards, outlined secondary buttons, and photo and location side by side on the report form. On phones, frosted cards without the frame. It passed the tests and the browser checks and was live for a short time.
- **Taken back (`2352e34`):** the code went back to exactly what it was after session 18 (`ba5fb5e`). Reports, photos, accounts and the database were not touched.
- **After going back:** build and type-check pass, lint has its 1 known warning, and 102 unit tests pass. The 9 database tests were skipped in that run; they last passed earlier in this session, on the framed version.
- **To bring the frame back:** `git revert 2352e34`.

**Where things stand:** the live site has the session 18 design. Photo uploads work there. Reset emails still wait for the `SMTP_*` settings in Vercel.

### Session 20 — 29 Dec 2026: OpenStreetMap instead of Google Maps

Asked: "use open map instead of google map".

- **Already on OpenStreetMap:** every map inside the app. Only two links still opened Google Maps.
- **Open in maps** (admin report page) now opens openstreetmap.org with a marker on the place.
- **Directions** (worker task page) now opens OpenStreetMap driving directions. OpenStreetMap does not fill in the start by itself, so the button reads the worker's position first. If that is refused or fails, only the destination is filled in. OpenStreetMap shows the route as a list and a line; it has no spoken navigation.
- **Checked:** types, lint (1 known warning), 106 unit tests and the build pass; the 9 database tests were skipped. The button was tried on its own in headless Chrome with position allowed, refused, missing and slow, and with new tabs blocked. Not checked: a real phone.

### Session 21 — 29 Dec 2026: frosted glass cards for admin

Asked: "make the floating cards glass, glassmorphism, in admin side".

- **Changed:** the cards on every admin page and the admin profile are now frosted glass: a pale frost instead of the dark tint, a stronger blur, a bright rim and a deeper shadow, so they float above the leaves. Small text on them is slightly lighter. Citizen and worker pages are unchanged.
- **Where:** the `.on-dark.desk` rules in `src/theme/gradients.css`, with denser versions in `src/theme/glass.css` for reduced transparency and for browsers that cannot blur.
- **Checked** in headless Chrome on a local copy of the sample database: ten admin pages at desktop size, phone size, and phone size with reduced transparency. The lowest text contrast is 4.6:1 and nothing overflows. Types, lint (1 known warning), 115 tests including the 9 database tests, and the build pass. Not checked: Safari, Firefox and a real phone.

### Session 22 — 29 Dec 2026: broken report photos

Asked: "images are broken. when clicked it show pretty print error" (Chrome's view of the raw error reply).

- **Photos are safe:** the three photos of the report from 28 Dec, 11:20 pm, are in the Supabase bucket.
- **Found:** `SUPABASE_SERVICE_ROLE_KEY` is empty in `.env` on this computer. A copy of the site running here reads the online database but looks for the photos in the local folder, so they show as missing. Fix: paste the same key as in Vercel into `.env` and restart. The live site had a separate problem, see session 23.
- **Clearer failures:** a photo that cannot be shown is now a tile with the reason and a Try again button, instead of a broken icon that links to raw JSON. List thumbnails become an icon, profile pictures the initials (`src/components/photo.tsx`). The server now says that online storage is not connected, instead of "missing".
- **Checked:** types, lint (1 known warning), 116 tests including the 9 database tests, the build, and 8 browser checks on a local database without the key. Not checked: photos on the live site, which needs an admin sign-in.

### Session 23 — 29 Dec 2026: photos on the live site

Asked: "make sure to upload photos to live, and fix this", with a picture of "Photo storage cannot be reached right now".

- **Live site:** photos could not be read from the bucket, although the files were there. Downloads now use Supabase's documented address (`object/authenticated/…`) and try a second time. After this change the live site reads the newest photo. The exact earlier cause is not known: it was only in Vercel's log.
- **Status check:** `GET /api/v1/health` says whether the site can reach the database and read the newest photo, and in one word what is wrong (`key-refused`, `key-malformed`, `timeout`, …). It never shows a setting.
- **Uploads always go online:** a copy on this PC that uses the online database without the storage key now refuses photos with a clear message, instead of saving them only here.
- **Pasted settings:** quotes, spaces and extra paths in the storage settings are tidied up.
- **Checked:** types, lint (1 known warning), 118 tests including the 9 database tests, and the build. Not checked: a new upload on the live site, which needs a sign-in.

### Session 24 — 29 Dec 2026: new login, after a video

Asked: "make the login like this, but keep the color", with a 16-second screen recording.

- **Like the video:** logo on the card, "Welcome back", labels inside the fields that move up, an eye that shows the password, four bars that fill while typing, a button that closes to a spinner and then a green tick, and a card that turns over to "Hi (name)" with confetti. The colours, the glass and the leaves are the site's own.
- **Different on purpose:** no Google, Apple or Passkey buttons, because the site has no such sign-in; "Create a citizen account" is there instead. The greeting shows the real name, picture and number of new notifications. It opens the person's pages by itself after about 1.5 seconds; the two buttons go straight to a page.
- **Kept:** a refused login still says "Nope" and shakes; the new-account page is still called "Sign in". It and the two password pages have the same card and fields.
- **Reduced motion:** no turning, no confetti, the same steps.
- **Where:** `auth-card.tsx`, `auth-forms.tsx`, `NopeButton` in `button.tsx`, `src/theme/auth.css`. The login API also returns the picture address and the number of unread notifications.
- **Checked:** types, lint (1 known warning), 125 tests including the 9 database tests, the build, and 49 checks in headless Chrome on a local database (desktop, phone, reduced motion, new account). Not checked: Safari, Firefox and a real phone.

### Session 25 — 29 Dec 2026: keeping the free Supabase project awake

Asked: "to avoid Supabase suspension set up a cron job on this computer, it should trigger by itself after the system is turned off and rebooted".

- **Why:** Supabase pauses a free project after a week with too few database requests. Its guide says that a few a day are typically enough, not that they are a guarantee.
- **What:** `scripts/keep-awake.ps1` opens the live site's status page, which reads the database, three times per run. It holds no password or key.
- **When:** a Windows scheduled task, "Smart Waste Watch - keep Supabase awake", runs it one minute after logging in to Windows and every 4 hours while the computer is on. Missed runs are made up for.
- **Look or remove:** run the script with `-Status` or `-Uninstall`. Run `-Install` again if the project folder moves. The log is `%LOCALAPPDATA%\SmartWasteWatch\keep-awake.log`.
- **Limit:** it cannot run while the computer is off, or before someone logs in. That is what the backup below is for.
- **Backup on Vercel:** four jobs in `vercel.json` (`crons`) open the same status page once a day each, in the hours from 02:00, 08:00, 14:00 and 20:00 UTC (07:30, 13:30, 19:30 and 01:30 in India). They run whether or not this computer is on. The free plan allows each job one run a day, at any time within its hour. They are listed in the Vercel project under Settings → Cron Jobs.

### Session 26 — 29 Dec 2026: status labels without the pill

Asked, with a picture of the "In Progress" label: "change the eyebrow pill into more not look like AI".

- **Before:** a rounded capsule with a soft tint and a coloured dot, the same for every status.
- **Now:** no box and no dot. Each status has its own small line icon and its name in colour: a tray for Submitted, an eye for Under Review, a stamp for Approved, a person with a tick for Assigned, a truck for In Progress, a ringed tick for Completed, a barred circle for Rejected, two sheets for Duplicate, a turning arrow for Reopened.
- **Where:** `StatusChip` in `src/components/ui.tsx`, so every list, report and timeline changed together. The example card on the start page now uses it too; its own peach pill (`.ticket-badge`) is gone.
- **Checked:** types, lint, 125 tests including the 9 database tests, the build, and the start, admin, citizen and worker pages in headless Chrome at desktop and phone size (text 7.4:1 or better, icons 5:1 or better). The test data has no Rejected or Reopened report, so those two were not seen on a page.
- **Known:** on a 390 px phone, "Under Review" and "In Progress" still shorten the reference number in the citizen's list. The full number is on the report page.

### Session 27 — 29 Dec 2026: the top bar hides while scrolling

Asked, with a screen recording: "when you scroll up: hide the nav bar on top or blend the floating cards in the back of the nav bar". Cards were cut off in a hard line at the bar's lower edge. Both were done.

- **Hides:** the bar slides away while the reader moves down a page and comes back after a small move up, at the top of the page and on every new page. It stays while the menu or the notifications are open, and when it is reached with the keyboard.
- **Blends:** the line under the bar is gone. Its glass runs on for 28 px and thins out, so cards melt into it.
- **Admin on a computer:** the side links move up into the free space and back.
- **Where:** `src/components/top-bar.tsx` (moved out of `app-shell.tsx`) and `.top-bar` in `src/theme/glass.css`. Every page with the bar has it. With reduced motion it hides without sliding.
- **Checked:** types, lint (1 known warning), 125 tests including the 9 database tests, the build, and 45 checks with real scrolling in headless Chrome (start, citizen and admin pages, desktop, phone, reduced motion). Not checked: Safari, Firefox and a real phone.
- **Noticed:** the recording shows the light admin design that was replaced on 28 Dec at 23:54 (`ba5fb5e`), so it was made on an older Vercel address or in a tab left open since then.

### Session 28 — 29 Dec 2026: PageSpeed 100

Asked: "PageSpeed Insights score 100 in all core areas". Accessibility, Best Practices and SEO already were; Performance was 70 on phones and 90 on computers for the start page, 95 for log-in, 93 for privacy.

- **Cause:** the first drawing of the page. The sunlight (a computed gradient under a mask) and the street map on the example card took about 0.2 s each, and leaves, glass and light all moved while the page was still loading.
- **Pictures instead of drawing:** `scripts/draw-art.mjs` makes `light-tall`, `light-wide` and `ward-map` in `public/art`. They look the same. Run it again to change them.
- **First page of a visit:** its contents are there at once, without an entrance. Two seconds after loading, the leaves, the light and the pollen start one after another (`canopy-motion.tsx`). Entrances and parting leaves play on every page after that.
- **Smaller:** 96 and 160 px logo files for the small logos; the leaf and the map are announced early; `robots.txt` added, because the check for it once timed out.
- **Result:** Lighthouse on the live site, phone settings, no graphics chip: start page (twice), log-in and privacy all 100/100/100/100.
- **How it was measured:** Lighthouse on this computer, not Google's own service: its free daily quota was used up and its website refuses automated browsers. Scores move by a few points between runs. With a graphics chip in battery saving, the same pages scored 68 to 87, because the first drawing waits for the chip. Compare runs only under the same conditions.
- **Checked:** types, lint (1 known warning), 125 tests including the 9 database tests, the build, old and new start page side by side, the order in which things start moving. Pages behind the log-in were not scored.

### Session 29 — 29 Dec 2026: one notification entry per report

Asked, with two pictures: "make the information for one report as one" and "fix the padding of the bar". Then: "update the history with current progress".

- **Notifications:** everything about one report is one entry now: its number once, the newest message in bold while unread, and up to four earlier ones under it with their times. Opening an entry marks all of it as read; the bin clears all of it. Messages about no report stay on their own.
- **The count on the bell** is the number of entries with something unread, not of messages. The greeting after logging in uses the same number.
- **Bottom bar on phones:** the circle was 8 px from the top edge and the labels sat close to the bottom one. Now there are 11 px above the circle and 11 px below the label, and pages leave 8 px more room for the bar.
- **Where:** `src/lib/client/notification-groups.ts`, `notification-bell.tsx`, `unreadCount` in `notification-service.ts`, `TabBar` in `shell-client.tsx`.
- **Checked:** types, lint (1 known warning), 128 tests (3 new), the build, and 13 checks in headless Chrome at desktop and phone size on a local database. Not checked: a real phone and Safari.
- **Still open:** reset emails need the `SMTP_*` settings in Vercel; on a phone the longer status names shorten the reference number in "My reports" (session 26); the keep-awake task has not been seen running after a restart (session 25).

## How to run

```bash
npm install
cp .env.example .env        # set SESSION_SECRET and the two database URLs
npx prisma migrate deploy   # create any missing tables
npx prisma generate         # generate the client
npm run dev                 # http://localhost:3000
npm run dev:mobile          # https, for phones on the same Wi-Fi (needs certificates/, see below)
```

`dev:mobile` expects `certificates/dev-key.pem` and `certificates/dev-cert.pem`, created with openssl with the PC's Wi-Fi address in the certificate's subject alternative names. If the Wi-Fi address changes, regenerate the certificate and update `allowedDevOrigins` in `next.config.ts`.

Demo accounts, created by `npm run setup` or `npm run db:seed` on a PostgreSQL database on this computer only. They do not exist in Supabase:

| Role | Email | Password |
| --- | --- | --- |
| Admin | admin@sww.local | Admin@1234 |
| Worker | worker1@sww.local / worker2@sww.local | Worker@1234 |
| Citizen | citizen1@sww.local / citizen2@sww.local | Citizen@1234 |

Public link: `npm run build`, then `npx next start -p 3001`, and in a second terminal `cloudflared tunnel --url http://localhost:3001`.

Checks: `npm test`, `npm run typecheck`, `npm run lint`, `npm run build`.

## Known limitations

- On Vercel, reset emails need the `SMTP_*` settings. Until then the site says that they are not set up.
- Pages and saves are slow while the database is in Ireland (see the status table).
- Without `SUPABASE_SERVICE_ROLE_KEY` in `.env`, a copy of the site on this PC cannot show photos uploaded on the live site, and refuses new ones.
- Photos uploaded before the bucket is set up are only on this PC. `npm run storage:copy` copies them.
- The wards are samples, not the corporation's official list.
- The AI classifier is a demo heuristic, not a trained model; no accuracy is claimed.
- Phone GPS and the in-app camera need https: use `npm run dev:mobile` (self-signed, so phones warn once) or a public tunnel link. Over plain http the camera falls back to the phone's camera app.
- Public tunnel links are temporary and need this PC to stay on.
- A reset email that the mail server refuses is only noted in the server log; the person can ask again.
- Admins cannot change another user's profile picture.
- Notifications are in-app only. Live updates use 15-second polling, not push.
- `npm audit` lists 4 high-severity warnings in Prisma's command-line tool; the offered fix is a breaking upgrade to Prisma 8.
- If the connection drops in the middle of a save, that save fails with "please try again" and nothing is stored. It is not repeated automatically, because it might already have gone through.
- During the 27 Dec button test, one browser message (React #412) appeared once with no visible effect; it did not come back in 16 more tries.
- Not tested directly: the late-GPS pin fix, the clearing map warning, and the order of possible duplicates (session 8).
- One lint warning remains by design: a full-page redirect to login when a session expires.
- The API lets a citizen edit a report before review and correct the AI category, but the citizen pages have no controls for either yet.

## Next steps

1. Set the final database and admin passwords, update the database settings in Vercel to match (Project → Settings → Environment Variables) and redeploy. Use port 6543 with `?pgbouncer=true&connection_limit=3&connect_timeout=30` for `DATABASE_URL` there.
2. Move the database to a Supabase project in the Mumbai region while it is nearly empty, then measure the speed again.
3. Create the real worker accounts on the admin Users page, and replace the sample wards with the official list.
4. After the move to Mumbai, repeat the workflow test there.
5. Try the app on a real iPhone and Android phone, especially the in-app camera, the stretching header, the glass and the motion. So far an Android phone has been used to sign in, open the citizen pages and get a GPS position on the live site.
6. Repeat the full API and browser test from session 13 on the new design, and move those scripts into the repository as automated tests.
7. Write the remaining SRS deliverables: API documentation, deployment guide and security checklist, demo walkthrough with screenshots.
8. Add the SMTP settings in Vercel and redeploy, then ask for one reset email on the live site.
9. Decide on the Prisma 8 upgrade; try it on a separate copy first.
10. Check whether the project guide requires MySQL for the final submission; the app now uses PostgreSQL.
