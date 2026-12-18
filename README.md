# Time Tracker

Full-stack time tracking for shift workers: an **Expo (React Native) mobile app** for employees, a
**Fastify API**, and a **React admin dashboard** for managers and admins, all on **Supabase**
(Postgres, Auth, Storage, Row Level Security). TypeScript everywhere.

| Folder | What it is | README |
|---|---|---|
| [`backend/`](backend) | Fastify 5 + Zod API. The only thing that talks to Supabase with privileged access. | [backend/README.md](backend/README.md) |
| [`mobile/`](mobile) | Expo SDK 58 app: clock in/out, breaks, shifts, history, profile. | [mobile/README.md](mobile/README.md) |
| [`dashboard/`](dashboard) | React 19 + Vite + Tailwind admin dashboard. | [dashboard/README.md](dashboard/README.md) |
| [`supabase/migrations/`](supabase/migrations) | Schema, RLS policies, triggers, storage buckets, grants. | below |
| [`docs/`](docs) | Video scripts and the hand-in checklist. | [video scripts](docs/video-scripts.md), [checklist](docs/hand-in-checklist.md) |

```
 Expo mobile app ──┐
                   ├──►  Fastify API (JWT check + role check on every route)  ──►  Supabase
 React dashboard ──┘                                                              Postgres + RLS, Auth, private Storage
```
Neither client holds a privileged key. The mobile app never talks to Supabase at all; the dashboard
uses Supabase only to sign in, then sends the access token to the API.

## Requirements
- **Node.js 22.13 or newer** (declared in each `package.json` as `engines`; development and testing were done on Node 26, and 22.13 itself was not run here).
- npm 10+.
- A free [Supabase](https://supabase.com) project.
- For the mobile app: the Expo Go app on a phone, or an iOS/Android emulator.

## Setup from a fresh Supabase project
1. **Create a project** at supabase.com. From *Project Settings > API* copy the project URL, the `anon` key and the `service_role` key.
2. **Run the migrations**, in this order, in *SQL Editor > New query* (paste the file, press Run):
   1. `supabase/migrations/0001_schema.sql`: tables, enums, RLS policies, triggers, the private `avatars` and `exports` buckets.
   2. `supabase/migrations/0002_grants.sql`: API-role privileges (new Supabase projects do not always grant them, which shows up as `permission denied for table profiles`).
3. **Backend**
   ```bash
   cd backend && npm install
   cp .env.example .env        # fill in SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY
   npm run doctor              # checks table access and the signup trigger
   npm run seed                # demo accounts + 2 weeks of shifts and entries
   npm run dev                 # http://localhost:3000
   ```
4. **Dashboard**
   ```bash
   cd dashboard && npm install
   cp .env.example .env        # public values only: VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, VITE_API_URL
   npm run dev                 # http://localhost:5173  (must be listed in the backend's CORS_ORIGINS)
   ```
5. **Mobile**
   ```bash
   cd mobile && npm install
   cp .env.example .env        # EXPO_PUBLIC_API_URL = an address the PHONE can reach (your computer's LAN IP, e.g. http://192.168.1.20:3000)
   npx expo start              # scan the QR code with Expo Go
   ```

### Password reset setup
In Supabase > *Authentication > URL Configuration > Redirect URLs*, add `http://localhost:5173/reset-password` (and your deployed dashboard URL). Set the same value as `PASSWORD_RESET_REDIRECT_URL` in `backend/.env`. Supabase's built-in email sender is limited to a few emails per hour; configure custom SMTP for heavier use.

## Test credentials
All seeded accounts share one password: **`Demo#Pass2026!`** (override with `SEED_PASSWORD=... npm run seed`).

| Use it for | Role | Email | Name |
|---|---|---|---|
| **Mobile app demo** | Employee | `employee@orderking.test` | Sara Hassan |
| **Dashboard demo** | Admin | `admin@orderking.test` | Hana Mostafa |
| Dashboard (manager view) | Manager | `manager@orderking.test` | Tamer Adel |
| More employees | Employee | `omar.farouk@orderking.test` | Omar Farouk |
| | Employee | `mariam.nabil@orderking.test` | Mariam Nabil |
| | Employee | `youssef.ibrahim@orderking.test` | Youssef Ibrahim |
| | Employee | `nour.elsayed@orderking.test` | Nour El-Sayed |
| | Employee | `karim.mansour@orderking.test` | Karim Mansour |

Employees are refused by the dashboard. The seed contains overtime, late arrivals, short breaks, and pending, approved and corrected entries.

### What `npm run seed` resets
Safe to re-run; it only touches the 8 seeded accounts and never other users. Each run:
- **Resets the password** of every seeded account to the demo password. A password changed in the app is reverted.
- **Resets name, role and weekly target** to the seed values. A renamed profile is reverted.
- **Deletes and recreates all shifts, time entries and breaks** of those accounts, including a clock-in that is currently open.
- **Keeps profile photos.** `avatar_path` is not touched, so uploaded photos survive.

It refuses to run when `NODE_ENV=production`.

## Business rules
- **Breaks:** rules live in the `break_rules` table (default: 30 min after 6 h of work, 45 min after 9 h). A missing or short break is **deducted from paid time**.
- **Overtime:** paid time beyond the shift's planned paid time, or beyond 8 h on a day without a shift.
- **Late:** more than 5 minutes after the shift start.
- **Corrections:** a manager or admin can correct an entry (a note is required) and approve it. Nobody can correct or approve **their own** entry.
- **Reports are in UTC.** Days, weeks (Monday start) and months are bucketed in UTC and `from`/`to` are UTC dates. Cairo is UTC+2/+3, so an entry made between midnight and 02:00/03:00 Cairo time falls on the previous UTC day. This is the same in the summary, the CSV export and the dashboard KPIs. The shift planner, by contrast, uses the viewer's local week.

## Security
- **Roles are enforced on the server.** Every route verifies the JWT, then checks the role (`requireStaff`) before validation runs, so an employee gets 403 and never reaches handler code. Hiding a page in the UI is only a convenience. The role comes from the database; it is never accepted from the client, a trigger blocks privilege escalation, and the signup trigger always creates `employee`.
- **Service-role key lives only in `backend/.env`.** The dashboard and mobile bundles hold public values only (`VITE_*`, `EXPO_PUBLIC_*`). `.env` files are git-ignored; only `.env.example` files are tracked, and the git history was checked for secrets.
- **RLS on every table.** Clients can read only what they own (staff read all); writes go through the API.
- **Private storage, signed URLs only.** The `avatars` and `exports` buckets are private. The API returns short-lived signed URLs (1 hour), cached server-side so lists stay fast. A test checks that the bucket is not publicly readable.
- **Uploads:** images are identified by their first bytes (not the claimed type), limited to 2 MB and JPEG/PNG/WebP. Oversize uploads get a 413 instead of being stored truncated.
- **Rate limiting:** 120 requests/min per IP globally and 10/min on login, register, forgot-password and password change. If the API is deployed behind a proxy, set Fastify's `trustProxy` so the limit keys on the real client IP.
- **Helmet and CORS** are on; CORS only allows the origins in `CORS_ORIGINS`.
- **Passwords:** minimum 8 characters, validated with Zod on the server. Changing it requires the current password and revokes the old session. **Forgot password:** the emailed link opens the dashboard's public `/reset-password` page; the API accepts only a recovery token for it, so a stolen normal session cannot reset a password. Login errors are generic and password-reset requests do not reveal whether an email exists.
- **CSV export** neutralises spreadsheet formulas (`=`, `+`, `-`, `@`) in names.
- **Mobile session:** the JWT is stored only in `expo-secure-store` and the app signs out at expiry and on any 401.

## Quality checks
Run in each of `backend`, `dashboard` and `mobile`:
```bash
npm run lint
npm run typecheck
```
And in `backend`:
```bash
npm test          # unit tests for break rules, overtime and late detection
npm run smoke     # end-to-end API check against the real database (temporary users, cleaned up)
```

## Videos
- **Walkthrough (4 to 5 min, English):** [Watch on Google Drive](https://drive.google.com/file/d/1oRXlHL1HwSnBaRflAllGnNDH_047yrf-/view?usp=drivesdk)
- **Mobile Application Strength Showcase (2 to 3 min, English):** [Watch on Google Drive](https://drive.google.com/file/d/1En6biN3fn7yQ86nsNQb6oR9V2mRqtkvj/view?usp=drivesdk)

## Demo and hand-in
- [Walkthrough and Strength Showcase video scripts](docs/video-scripts.md)
- [Hand-in checklist](docs/hand-in-checklist.md)

## Future work
- **Correction requests:** let an employee send a message plus proposed clock-in/out times for an entry or a forgotten clock-in; admins see pending requests in the dashboard and approve (which applies the correction with the message as the note) or reject. Needs a `correction_requests` table with RLS, API routes, a History button on mobile and a pending queue on the dashboard.
- Dark/light theme, push notifications for shifts and approvals, and Realtime updates in the dashboard (it polls every 30 s today).
- Reports in a chosen time zone (for example Africa/Cairo) instead of UTC.
- Reassigning a shift to another employee (today: cancel and re-create).
