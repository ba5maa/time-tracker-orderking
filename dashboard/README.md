# Admin dashboard (React 19 + Vite + TypeScript + Tailwind)

Web dashboard for managers and admins: live attendance, time-entry review, shift planning and reports.
See the [root README](../README.md) for the full setup and test credentials.

## Setup
1. Start the backend (`../backend`, `npm run dev`) and seed it (`npm run seed`).
2. `cd dashboard && npm install` (Node 22.13 or newer).
3. `cp .env.example .env` and set:
   - `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`: **public** values from Supabase > Project Settings > API.
   - `VITE_API_URL`: the backend, e.g. `http://localhost:3000`.
4. `npm run dev`, then open http://localhost:5173 (the backend's `CORS_ORIGINS` must include this origin).

Test login: `admin@orderking.test` / `Demo#Pass2026!` (or `manager@orderking.test`). Employee accounts are refused.

Scripts: `dev`, `build`, `preview`, `lint`, `typecheck`.

## Pages
| Page | What it does |
|---|---|
| Login | Supabase Auth sign-in. After sign-in the API reports the role; employees are signed straight back out. "Forgot password?" emails a reset link. |
| Reset password (`/reset-password`) | Public page opened from the reset email: choose a new password (min. 8 characters, validated again on the server). Works for employees too, who cannot use the dashboard itself. The token is removed from the address bar on load. |
| Dashboard | KPI cards (clocked in now, hours this week, overtime, late arrivals today) and "Who is clocked in". Polls every 30 s; the refresh icon forces a reload. |
| Time Entries | Filter by employee / date / status, paginated. **Correct** times (note required) and **Approve**. You cannot correct or approve your own entries. |
| Shifts & Reports | Weekly planner (**+ New shift**, `+` in every day cell, click a shift to edit; **Cancel shift** asks for confirmation and cancelled shifts stay visible with a badge) and hours reports by day / week / month with CSV export. |

### Detail dialogs
- **Employee timeline:** one reusable dialog, opened from a "Who is clocked in" row, a Time Entries row (for that entry's day), a KPI list row, or an employee name in the planner. It has previous/next-day arrows and a day bar: planned shift (outline), worked time (green), breaks (amber), late arrival (red marker), overtime (blue) and a live marker while someone is still clocked in, followed by clock in/out, breaks, paid hours, overtime and a status badge.
- **KPI cards** are clickable: Late arrivals, Hours this week (a bar per employee with the weekly target), Overtime and Clocked in each open a list with a one-line explanation; every row opens the timeline.
- **Photos:** one `Avatar` component with a lazy-loaded image and an initials fallback (while loading, and if the image is missing or broken). Photo URLs arrive in the same API response as the rows, so tables are not slowed down.

## Structure
```
src/auth/        AuthProvider: Supabase session + role check via GET /auth/me
src/api/         React Query hooks for every endpoint used
src/lib/         API client, env validation, formatting helpers, types
src/components/  UI kit (Button, Card, Modal, centered detail dialog (`SidePanel`), form fields, badges, states) and Avatar
src/panels/      Employee timeline and KPI list dialogs (+ provider so any page can open them)
src/layout/      Responsive sidebar shell
src/pages/       Dashboard, TimeEntries, ShiftsReports (+ PlannerTab, ReportsTab), Login
```

## Security notes
- The browser only holds the **anon** key (public by design). The service-role key never leaves the backend.
- Supabase is used only to sign in. All data goes through the API, which verifies the token and checks the role on every request; hiding a page in the UI is a convenience, not the protection.
- The planner uses your **local** week; reports group in **UTC** (noted under the report table).

## Not included
Dark/light theme and Realtime updates (the dashboard polls instead). See "Future work" in the root README.
