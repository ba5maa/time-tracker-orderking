# Backend (Fastify + TypeScript)

REST API for the time tracker. Talks to Supabase with the service-role key; every route
verifies the caller's JWT and checks their role.

## Setup
1. `npm install`
2. `cp .env.example .env` and fill in the Supabase values.
3. Run `../supabase/migrations/0001_schema.sql` in the Supabase SQL editor.
4. `npm run dev` (http://localhost:3000)

Scripts: `dev`, `build`, `start`, `typecheck`, `test`, `seed`.

## Database checks and demo data
- `npm run doctor`: verifies table access and the signup trigger (uses a temporary user).
- `npm run seed`: creates demo accounts plus 2 weeks of shifts/entries. Safe to re-run; it only
  resets the seeded accounts. Refuses to run when `NODE_ENV=production`.
- `npm run smoke`: end-to-end API check against the real database (temporary users, cleaned up).
- `npm test`: unit tests for break rules and overtime.

### Test credentials (password `Demo#Pass2026!`, override with `SEED_PASSWORD`)
| Role | Email |
|---|---|
| Admin (dashboard demo) | admin@orderking.test |
| Manager | manager@orderking.test |
| Employee (mobile demo) | employee@orderking.test |
| Other employees | omar.farouk / mariam.nabil / youssef.ibrahim / nour.elsayed / karim.mansour @orderking.test |

Run migrations `0001_schema.sql` then `0002_grants.sql` first.

## Reports use UTC
`/reports/summary`, `/reports/export` and `/reports/dashboard` group days, weeks (Monday start) and
months in **UTC**, and `from`/`to` are UTC dates. Cairo is UTC+2/+3, so an entry made between
midnight and 02:00/03:00 Cairo time is counted on the previous UTC day. This is intentional and
consistent across the summary, the CSV export and the dashboard KPIs.
