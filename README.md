# SWEETY

A personal glucose log for Kenpath’s Junior Full Stack Developer take-home. Record up to four readings a day and review daily or monthly summaries. For personal tracking only, not medical advice.

**Live demo** · [Open SWEETY](https://sweety-sm3h.onrender.com)

## Run locally

Use Node.js 22.15 or newer in the 22.x line, npm 10, and Docker with Compose v2. Run these commands from the repository root in PowerShell or a POSIX shell. The second command creates a new local .env with random secrets and refuses to overwrite an existing file.

```sh
npm ci
node -e "const fs=require('node:fs'),key=()=>require('node:crypto').randomBytes(32).toString('hex');fs.writeFileSync('.env',fs.readFileSync('.env.example','utf8').replace('POSTGRES_PASSWORD=','POSTGRES_PASSWORD='+key()).replace('JWT_SECRET=','JWT_SECRET='+key()),{flag:'wx'})"
docker compose up -d --wait
npm run migrate
npm run seed
npm run dev
```

Open **http://localhost:5173**. Use the exact hostname because writes check the browser origin. The optional fictional demo is **vaibhav@example.text** with password **vaibhav-demo-574**. Seed before registering that address. Rerunning the seed fills missing demo slots across this and the previous month without overwriting existing values. It leaves today's dinner open on a fresh database. Never seed a production database.

- Run the processes separately with `npm run server` and `npm run client`. Express listens on 127.0.0.1 port 3000. Vite proxies /api. Stop with Ctrl+C. `docker compose stop` preserves data.
- For an existing PostgreSQL 17 instance use a local role named sweety with CREATEDB, access to postgres, and ownership of the app databases. Set POSTGRES_PASSWORD and PGPORT in .env and skip Compose. The default host is 127.0.0.1. Changing the Compose password after volume initialization does not change the stored database password.
- `npm run migrate` creates missing databases and applies the repeatable initial schema to sweety. Tests apply it separately to sweety_test. Future schema changes should use new numbered migrations.
- `npm run build` creates client/dist. To test the built UI locally stop both dev processes, set APP_ORIGIN to http://127.0.0.1:3000 and run `npm start`. Restore the Vite origin before resuming development. For deployment set NODE_ENV=production, configure an HTTPS APP_ORIGIN without a trailing slash and terminate TLS in front of Express. Keep JWT_SECRET private and use a dedicated least-privileged runtime role for deployment.

## Deploy on Render

Create a Render PostgreSQL database and a Web Service in the same region. Connect the Web Service to this repository's `main` branch and leave Root Directory blank.

| Render setting | Value |
| --- | --- |
| Build Command | `npm ci --include=dev && npm run build` |
| Start Command | `npm run start:hosted` |
| `DATABASE_URL` | Render PostgreSQL Internal Database URL |
| `NODE_ENV` | `production` |
| `JWT_SECRET` | A randomly generated secret of at least 32 characters |
| `APP_ORIGIN` | Exact HTTPS service URL without a trailing slash |

Render supplies `PORT`. Use `/api/health` for the health check. The hosted start command applies the initial schema to the configured database before starting Express. The database role needs permission to create tables during this step. If migrations run separately with a dedicated role, use `npm run migrate:hosted` for that step and `npm start` for the service.

Open the deployed URL, register a fictional account, save a reading and confirm it appears in the report after refreshing. Use `npm run seed` only with your local database.

## How it works

- **client/src** contains React Router pages, a native modal form, a fetch wrapper and responsive CSS. The initial session check chooses between the dashboard and account pages. The date drives both API reads. Changing a report tab leaves the daily log in place. The monthly Recharts bundle loads on demand. Missing days have no point. The accessible text view lists the same daily averages.
- **shared/rules.js** defines the four slots, glucose validation and the Asia/Kolkata day boundary. Dates travel as YYYY-MM-DD strings. PostgreSQL stores DATE and returns formatted strings. The UI formats calendar labels in UTC to preserve the same digits in every browser timezone. Audit timestamps use timestamptz.
- **server** uses Express routes, ownership checks, controllers, a SQL reporting service and a pg connection pool. Email is trimmed and lowercased. Passwords use bcrypt cost 12. An eight-hour signed JWT carries the account ID in an HttpOnly, SameSite=Strict cookie with Secure enabled in production. Writes require an exact Origin match. Registration and login share a 20-attempt limit per IP per 15 minutes. Logout clears the cookie. A copied token remains valid until expiry. Rate limits are process-local.
- **server/database/001.sql** defines users and readings. The unique index on (user_id, reading_date, time_slot) covers date lookups. Four legal slots and unique keys imply at most four entries per day. Concurrent inserts rely on PostgreSQL uniqueness. Every reading query uses the authenticated ID. Values are bound as SQL parameters. Database creation uses only two hard-coded names.

## HTTP API

Use JSON bodies and keep cookies between calls. Send the configured Origin on POST, PATCH and DELETE. Success returns JSON. Errors use `{"error":"message"}`.

| Method and path | Input and result |
| --- | --- |
| GET /api/health | Database connectivity, ok |
| POST /api/auth/register | name, email, password → 201 user and session |
| POST /api/auth/login | email, password → user and session |
| POST /api/auth/logout | Clears cookie, ok |
| GET /api/auth/me | Current user with id, name and email |
| GET /api/readings?date=2026-10-15 | readings and hasMore, ordered by slot |
| GET /api/readings?page=1&limit=20 | Across dates, newest first. Optional date filter. Limit 1–100 |
| POST /api/readings | date, slot, value → 201 reading |
| PATCH /api/readings/:id | Changed reading fields → updated reading |
| DELETE /api/readings/:id | Deletes owned reading, ok |
| GET /api/reports?date=2026-10-15 | reports containing daily, mtd and previous |

Example reading body

```json
{"date":"2026-10-15","slot":"After lunch","value":122}
```

Registration accepts a nonblank name up to 80 characters, valid email and password of at least 8 characters and at most 72 UTF-8 bytes. Use a real calendar date through today, a numeric integer from 40 through 600 mg/dL, and exactly one of Morning (fasting), After breakfast, After lunch or After dinner. Edits may retain their original slot.

| Status | Meaning |
| --- | --- |
| 200 / 201 | Success / creation |
| 400 | Invalid input, including missing glucose, decimals, future dates or invalid slots |
| 401 / 403 | Missing or invalid credentials / untrusted origin |
| 404 | Missing or unowned reading |
| 409 | Duplicate email or occupied date and slot |
| 429 / 500 | Authentication rate limit / unexpected server failure |

For 15 Oct 2026, daily covers 15 Oct, mtd covers 1–15 Oct and previous covers 1–30 Sep. SQL computes count, min, max and average rounded to one decimal across all individual readings, inclusive of both endpoints. Empty reports have count 0 and null statistics. Monthly trend points average each recorded day independently.

## Verification and review

```sh
npm run lint
npm test
npm run build
```

**Tests truncate users and dependent readings in sweety_test.** Reserve that database for the suite. Vitest, Supertest and React Testing Library ran on Windows with Node 22.15 and PostgreSQL 17.12. All 13 tests passed across two files. Lint and Vite production build passed. Vite reported ignored use-client directives from dependencies. The local HTTP smoke check verified health, login, readings and reports through Vite. Two seed runs in the test database each produced 243 fictional readings from 1 Nov through 31 Dec 2026. Docker Compose and visual browser checks were not run in this environment.

| Review stage | Run and inspect | Explain |
| --- | --- | --- |
| Storage | Repeat migrate and seed, inspect the unique constraint | Database constraints handle simultaneous submissions |
| API | npm test, inspect server/tests/api.test.js | Hashing, cookies, isolation, CRUD, bounds, concurrent duplicates, pagination, January rollover, leap February, empty reports and rounding |
| UI | npm run dev, try keyboard navigation, narrow widths and failed requests | Shared validation gives immediate feedback. The server revalidates all writes |
| Reports | Switch months, compare the text trend and daily log | Daily averages and a reading-weighted period average answer different questions |

The dashboard intentionally shows only the selected day's history. Pagination is available through the API. Future improvements include browser automation, session revocation and deployment-specific database permissions.

## Demo checklist · about 2½ minutes

- **0:00–0:25** Register a fictional account, show the empty dashboard, sign out and sign in as Mira.
- **0:25–1:05** Add dinner today. Try an empty value and 39. Save 118, edit to 121, then try an occupied slot.
- **1:05–1:30** Cancel deletion, then confirm it. Refresh to show persistence.
- **1:30–2:05** Compare daily, month-to-date and previous month. Pick a mid-month date and read the exact endpoints. Select 15 Jan 2024 to show December rollover even without data.
- **2:05–2:30** Narrow to phone width, tab through controls, open and dismiss the dialog with Escape, then sign out.

## Screenshots

Capture genuine screenshots after review using fictional data. Suggested views are sign-in, dashboard, monthly trend and mobile reading form.

## AI assistance

OpenAI Codex assisted with architecture, generated implementation code, styling, tests and documentation, ran local checks and investigated failures. Review the code and verify the interface before submission. No screenshots or manual verification results have been fabricated.
