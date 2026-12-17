# Admin dashboard (React + Vite + TypeScript + Tailwind)

Web dashboard for managers and admins: live attendance, time-entry review, shift planning and reports.

## Setup
1. Start the backend (`../backend`, `npm run dev`) and seed it (`npm run seed`).
2. `cd dashboard && npm install`
3. `cp .env.example .env` and set:
   - `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`: **public** values from Supabase > Project Settings > API.
   - `VITE_API_URL`: the backend, e.g. `http://localhost:3000`.
4. `npm run dev` then open http://localhost:5173 (the backend's `CORS_ORIGINS` must include this origin).

Test login: `admin@orderking.test` / `Demo#Pass2026!` (or `manager@orderking.test`). Employee accounts are refused.

Scripts: `dev`, `build`, `preview`, `typecheck`.

## Pages
| Page | What it does |
|---|---|
| Login | Supabase Auth sign-in. After sign-in the API reports the role; employees are signed straight back out. |
| Dashboard | KPI cards (clocked in now, hours this week, overtime, late arrivals today) and a "who is clocked in" list. Polls every 30 s. |
| Time Entries | Filter by employee / date / status, paginated. **Correct** times (note required) and **Approve**. You cannot correct or approve your own entries. |
| Shifts & Reports | Weekly shift planner (add / edit / cancel, overnight shifts, overlap protection) and hours reports by day / week / month with CSV export. |

Sidebar layout; below 1024 px the sidebar becomes a slide-in menu (tablet friendly). Every page has loading skeletons, error and empty states, and actions confirm with toasts.

## Structure
```
src/auth/        AuthProvider: Supabase session + role check via GET /auth/me
src/api/         React Query hooks for every endpoint used
src/lib/         API client, env validation, formatting helpers
src/components/  UI kit (Button, Card, Modal, form fields, badges, states)
src/layout/      Responsive sidebar shell
src/pages/       Dashboard, TimeEntries, ShiftsReports (+ PlannerTab, ReportsTab), Login
```

## Security notes
- The browser only holds the **anon** key (public by design). The service-role key never leaves the backend.
- Supabase is used only to sign in. All data goes through the API, which verifies the token and checks the role on every request; hiding a page in the UI is a convenience, not the protection.
- The planner uses your **local** week; reports group in **UTC** (noted under the report table).
- Dark/light theme and live Realtime updates were left out of scope (the dashboard polls instead).
