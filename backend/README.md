# Backend (Fastify 5 + TypeScript)

REST API for the time tracker. It talks to Supabase with the service-role key; **every route verifies the
caller's JWT and checks their role on the server**. See the [root README](../README.md) for the full setup
from a fresh Supabase project, the test credentials and the security overview.

## Setup
1. `npm install`
2. `cp .env.example .env` and fill in the Supabase values (the service-role key stays in this file only).
3. Run `../supabase/migrations/0001_schema.sql`, then `0002_grants.sql`, in the Supabase SQL editor.
4. `npm run doctor` (checks table access and the signup trigger), then `npm run seed`.
5. `npm run dev` (http://localhost:3000). Requires Node 22.13 or newer.

## Environment (`.env.example`)
| Variable | Purpose |
|---|---|
| `PORT`, `HOST`, `NODE_ENV` | Server binding. The seed refuses to run when `NODE_ENV=production`. |
| `CORS_ORIGINS` | Comma-separated browser origins allowed to call the API (the dashboard). |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY` | Project URL and public key (used for sign-in and password checks). |
| `SUPABASE_SERVICE_ROLE_KEY` | **Secret.** Server only. |
| `PASSWORD_RESET_REDIRECT_URL` | Where the reset-password email link points: the dashboard's public `/reset-password` page (`http://localhost:5173/reset-password`). It must also be listed in Supabase > Authentication > URL Configuration > Redirect URLs. |

## Scripts
| Script | What it does |
|---|---|
| `npm run dev` / `build` / `start` | Watch mode / compile / run the compiled server. |
| `npm run lint` | ESLint (typescript-eslint). |
| `npm run typecheck` | `tsc --noEmit`, strict mode. |
| `npm test` | Unit tests for break rules, overtime and late detection (`src/services/timeRules.ts`). |
| `npm run smoke` | End-to-end API check against the real database: roles, validation, avatars (upload, remove, signed URLs, oversize), password change, reports, CSV. Creates temporary users and deletes them. |
| `npm run doctor` | Verifies table access and the signup trigger. |
| `npm run seed` | Demo accounts and 2 weeks of data. See below. |

### What `npm run seed` resets
Only the 8 seeded accounts, never other users. Each run **resets their passwords** to the demo password, **resets name, role and weekly target**, and **deletes and recreates their shifts, time entries and breaks** (including an open clock-in). **Profile photos are kept.**

## API
All routes except `/health`, `/auth/register`, `/auth/login` and `/auth/forgot-password` require `Authorization: Bearer <access token>`.
"Staff" means manager or admin; employees get `403`. Errors are always `{ statusCode, error, message }`.

| Route | Who | Purpose |
|---|---|---|
| `POST /auth/register`, `/auth/login`, `/auth/forgot-password` | public (10/min) | Register (always `employee`), sign in, request a reset email. |
| `GET /auth/me` | any user | Profile with a short-lived signed `avatarUrl`. |
| `POST /auth/reset-password` | public (10/min) | Finishes a reset from the emailed link. Accepts only a recovery token (not a normal login token); min 8 characters. |
| `PATCH /auth/me` | any user | Change your display name only. |
| `POST /auth/me/password` | any user (10/min) | Change password; needs the current one; min 8 characters; revokes the old session. |
| `POST` / `DELETE /auth/me/avatar` | owner | Upload (JPEG/PNG/WebP, 2 MB) or remove your photo. |
| `POST /time-entries/clock-in`, `/clock-out`, `GET /current`, `GET /my` | any user | Your own clock. `/current` also returns `serverTime`. |
| `POST /time-entries/:id/breaks`, `PATCH /breaks/:id/end`, `GET /break-rules` | any user | Breaks (own entries only). |
| `GET /shifts/my` | any user | Your shifts. |
| `GET /shifts`, `POST /shifts`, `PATCH /shifts/:id` | staff | Plan, edit and cancel shifts (overlap protected). |
| `GET /time-entries`, `PATCH /time-entries/:id`, `PATCH /time-entries/:id/approve` | staff | Review, correct (note required) and approve; never your own entry. |
| `GET /employees` | staff | People list with signed avatar URLs. |
| `GET /reports/summary`, `/dashboard`, `/export` | staff | Hours, overtime, late arrivals; KPI detail lists; CSV via a signed URL. |

## Notes
- **Reports use UTC.** Days, weeks (Monday start) and months are bucketed in UTC, and `from`/`to` are UTC dates. Cairo is UTC+2/+3, so an entry made between midnight and 02:00/03:00 Cairo time counts on the previous UTC day. This is the same in the summary, the CSV export and the dashboard KPIs.
- **Avatars:** the bucket is private. Lists sign all paths in one storage call and cache the URLs for 50 minutes; failures degrade to "no photo".
- **Rate limits:** 120 requests/min per IP globally, 10/min on auth routes. Behind a proxy, enable Fastify's `trustProxy`.
