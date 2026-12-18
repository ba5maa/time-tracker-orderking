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
- [ ] Forgot password works end to end: request the email from the app or dashboard login, open the link, set a new password, sign in. (The Supabase redirect-URL allow-list step is in the root README.)
- [ ] Business rules documented: breaks, overtime, late, own-entry restriction, reports in UTC.
- [ ] "Future work" section in the root README (correction requests and others).

## Videos
- [ ] **(you)** Walkthrough video, **MP4, English**, 4 to 5 minutes, following [video-scripts.md](video-scripts.md). The brief requires it to show: mobile clock in, start and end break, clock out; the dashboard entry just recorded being corrected or approved, then the weekly report; a brief look at the code structure and one technical decision.
- [ ] **(you)** Mobile Application Strength Showcase, **MP4, English, voice-over, no slides**, 2 to 3 minutes (submissions without it are not evaluated): names the area in the first seconds, shows two or three flows, explains the server-clock timer with code.
- [ ] **(you)** Check both videos: audio is clear, no secrets or `.env` on screen, resolution readable.
- [ ] **(you)** Upload both (Google Drive, Loom or WeTransfer) and replace the two `TODO` links in the root README under **Videos**. The brief requires both links to be in the README. Check the links open without signing in.

## Submit
- [ ] **(you)** Submission is a GitHub link (or ZIP) plus the MP4 recordings; confirm the deadline and where to send it.
- [ ] **(you)** Push to the repository you are submitting, and if it is private make sure the reviewers have access.
