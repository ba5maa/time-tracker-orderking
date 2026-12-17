# Hand-in checklist

Tick everything before submitting. Items marked **(you)** are yours to do; the rest are already done and re-checkable with the command shown.

## Code and repo
- [ ] **(you)** Review the changes and commit them yourself (nothing here has been committed by the assistant). Include the root `.nvmrc`, `docs/`, and the lint configs in each folder.
- [ ] Three folders exist at the top level: `backend/`, `mobile/`, `dashboard/`. Each has a `README.md` and a `.env.example`.
- [ ] No secrets in the repo or its history: `git ls-files | grep -iE "\.env"` lists only the three `.env.example` files, and `git log --all --name-only | grep -iE "\.env"` shows nothing else.
- [ ] The service-role key appears only in `backend/.env`: `git grep -n SERVICE_ROLE` finds it only in backend source, `.env.example` and docs.
- [ ] `.env` files are in `.gitignore`.

## It runs from scratch
- [ ] On a fresh Supabase project: run `supabase/migrations/0001_schema.sql`, then `0002_grants.sql`; `npm run doctor`; `npm run seed` (steps in the root README).
- [ ] Node 22.13 or newer. **(you)** If you can, try once on Node 22.x; development here was on Node 26.
- [ ] Backend, dashboard and mobile start with the steps in their READMEs.

## Quality gates (run in each folder)
- [ ] `npm run lint` passes in `backend`, `dashboard` and `mobile`.
- [ ] `npm run typecheck` passes in all three.
- [ ] `backend`: `npm test` (8 unit tests) and `npm run smoke` ("All checks passed").
- [ ] `mobile`: `npx expo-doctor` (20/20) and `npx expo export --platform ios` and `--platform android` build.
- [ ] `dashboard`: `npm run build` succeeds.

## Data and credentials
- [ ] Seed data: 8 accounts (1 admin, 1 manager, 6 employees), 2 weeks of shifts and time entries, with overtime and late arrivals, plus upcoming shifts.
- [ ] Test credentials are in the root README: employee `employee@orderking.test` and admin `admin@orderking.test`, password `Demo#Pass2026!`.
- [ ] **(you)** Run `npm run seed` right before recording and again before submitting, so reviewers find clean data.

## Requirements from the brief
- [ ] Mobile: auth, clock in/out, breaks, shifts, history, profile.
- [ ] API: validation (Zod), role checks on every route, consistent error format, rate limiting, helmet, CORS.
- [ ] Database: RLS on all tables, private storage with signed URLs.
- [ ] Dashboard: live attendance, time-entry review with correction and approval, shift planner, reports with CSV export.
- [ ] Business rules documented: breaks, overtime, late, own-entry restriction, reports in UTC.
- [ ] "Future work" section in the root README (correction requests and others).

## Videos
- [ ] **(you)** Walkthrough video, 4 to 5 minutes, following [video-scripts.md](video-scripts.md).
- [ ] **(you)** Mobile Application Strength Showcase, 2 to 3 minutes: names the area in the first seconds, shows two or three flows, explains the server-clock timer with code.
- [ ] **(you)** Check both videos: audio is clear, no secrets or `.env` on screen, resolution readable.
- [ ] **(you)** Upload both and add the links to the root README (under the heading "Demo and hand-in") and to wherever the submission form asks.

## Submit
- [ ] **(you)** Confirm the submission format and deadline in `Time_Tracker_Task.pdf`.
- [ ] **(you)** Push to the repository you are submitting, and if it is private make sure the reviewers have access.
