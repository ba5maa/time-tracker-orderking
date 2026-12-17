# Video scripts

Two videos: a **4 to 5 minute walkthrough** of the whole project, and a **2 to 3 minute Mobile Application Strength Showcase**.
Speak naturally; the text below is a guide, with the on-screen action first and a suggested line after it.

## Before you record (both videos)
1. `cd backend && npm run seed`. This restores the demo data, including the demo employee's password (`Demo#Pass2026!`), name and shifts, and clears any open clock-in. Profile photos are kept.
2. Start the three apps: `npm run dev` in `backend` and `dashboard`, `npx expo start` in `mobile`. Confirm `npm run doctor` passes.
3. Phone: Expo Go, signed out, notifications silenced, screen recording on, brightness up. Dashboard: browser at 100% zoom, signed out.
4. Two ways to record both at once: phone screen recording plus the browser, then cut between them.
5. Keep the seeded **admin** (`admin@orderking.test`) and **employee** (`employee@orderking.test`) credentials ready. Never show `.env` files or Supabase keys on screen.

---

## Video 1: Walkthrough (target 4:30, limit 5:00)

| Time | On screen | Say |
|---|---|---|
| **0:00 to 0:25** | Root README: the architecture diagram and folder table. | "This is a time tracker for shift workers. An Expo mobile app for employees, a React dashboard for managers and admins, and one Fastify API in front of Supabase: Postgres, Auth and private Storage. The clients never hold a privileged key; every request goes through the API, which checks the role on the server." |
| **0:25 to 1:40** | **Mobile, employee.** Log in as `employee@orderking.test`. On *Clock*: clock in, show the live timer, start a break, end it. | "Employees sign in with email and password; the token lives in secure storage. Clocking in starts a live timer. When a break is owed, the app warns me, and the server deducts a missing break from paid time." |
| | *Shifts*: tap a shift to open its detail. | "Every shift opens a timeline of the planned day, with the break that is due after six hours, and planned versus actual if I clocked in." |
| | *History*: tap an entry. | "History shows work in green and breaks in amber, overtime, late arrival, the approval status, and a manager's correction note." |
| | *Profile*: change photo, edit name (fast), mention password change and Remove photo. | "I can change my photo, edit my name and change my password. The role and weekly target are read-only." |
| **1:40 to 3:15** | **Dashboard, admin.** Log in as `admin@orderking.test`. Point at the KPI cards and "Who is clocked in" (the employee should appear with their photo). | "Admins see live attendance. The employee I just clocked in appears here, with their photo." |
| | Click the employee row: the **timeline** dialog. Use the day arrows once. | "Clicking anyone opens one reusable timeline: the planned shift as an outline, worked time in green, breaks in amber, a red marker for a late arrival, overtime in blue, and a live dot while they are still clocked in." |
| | Close; click the **Late arrivals** KPI, then a row. Then **Hours this week**. | "Every KPI opens a list with a one-line explanation, and every row opens that person's timeline. Hours is a bar per employee against their weekly target." |
| | *Time Entries*: filter an employee, click a row (timeline), then **Correct** on an entry (note required) and **Approve**. Hover the disabled buttons on the admin's own entry. | "Managers correct entries with a required note and approve them. Nobody can correct or approve their own entry; the server enforces that." |
| **3:15 to 4:00** | *Shifts & Reports*: **+ New shift**, then click a shift: edit; **Cancel shift** and its confirmation; try an overlapping shift to show the error. Switch to *Reports*, group by week, **Export CSV**. | "The planner creates, edits and cancels shifts, with overlap protection. Reports group hours, overtime and late arrivals by day, week or month, and export to CSV. Reports are in UTC, which is documented in the README." |
| **4:00 to 4:40** | Terminal. Run (with a copied employee token) `curl -i localhost:3000/employees -H "Authorization: Bearer <employee token>"` to show **403**. Run `npm run smoke` and show "All checks passed." Show `.gitignore` and `git ls-files \| grep .env` (only `.env.example`). | "Security is enforced on the server. An employee calling a staff route gets a 403 before any handler runs. Row Level Security is on every table, the photo bucket is private and only short-lived signed URLs are returned, auth routes are rate limited, and secrets never enter git. The smoke test exercises all of this against the real database." |
| **4:40 to 5:00** | Root README, *Future work*. | "Lint, typecheck, unit tests and the smoke test all pass. Next steps are employee correction requests, a dark theme and push notifications." |

Tips: if time runs long, drop the Reports export and the password change.

---

## Video 2: Mobile Application Strength Showcase (target 2:30, limit 3:00)

**Rules for this video:** name the area in the first seconds, show two or three flows, then explain **one technical decision with the code**.

### 0:00 to 0:10: name the area
*On screen:* the app's Clock screen.
*Say:* "My strength area is the **mobile application**: an Expo and React Native app, in TypeScript, for employees to track their time."

### 0:10 to 1:25: three flows (about 25 seconds each)
1. **Clock in and break rules.** Clock in, show the live timer, start a break. *Say:* "Clock in starts a live timer. The break rules come from the server, so the app warns me when a break is owed, and the server stays the authority and deducts a missing break."
2. **Shift detail, planned versus actual.** Shifts tab, tap a shift. *Say:* "Tapping a shift shows the planned day on a timeline, with the break due after six hours, and below it planned versus actual: minutes late, paid versus planned."
3. **History detail and corrections.** History tab, tap a corrected entry. *Say:* "Each entry shows work in green and breaks in amber, overtime and late, its approval status, and the manager's correction note."

(Optional, if there is time: Profile, change photo and Remove photo. Skip it before cutting any of the three flows above.)

### 1:25 to 2:35: the technical decision, with code
**Decision: the live timer runs on the server's clock, not the phone's.**

*On screen:* split between the app and the code. Open these in order.

1. `mobile/src/api/queries.ts`, `useCurrentEntry` (about lines 26 to 36):
   ```ts
   queryFn: async (): Promise<CurrentEntry> => {
     const sent = Date.now();
     const res = await request<{ data: TimeEntry | null; serverTime: string }>('/time-entries/current');
     const received = Date.now();
     // Assume the response travelled for half the round trip.
     return { entry: res.data, clockOffsetMs: Date.parse(res.serverTime) - (sent + received) / 2 };
   },
   ```
2. `mobile/src/app/(tabs)/index.tsx` (about lines 37 to 39):
   ```ts
   const offset = current.data?.clockOffsetMs ?? 0;
   const deviceNow = useNow(!!open);
   const serverNow = deviceNow + offset; // the server's clock, so the timer matches the recorded times
   ```
3. `backend/src/routes/timeEntries.ts` (about line 114): `return { data: ..., serverTime: new Date().toISOString() };`

*Say:* "A time tracker is only trustworthy if the number on screen matches what gets paid. The server records clock-in with its own clock, but a phone's clock can be minutes wrong, or changed by the user. If the timer used `Date.now()` alone, the break warning and elapsed time could disagree with the server. So the current-entry endpoint also returns `serverTime`. The app measures the offset once, assuming the response took half the round trip, and every tick adds that offset to the phone's clock. The timer and the break-rule warnings are computed on `serverNow`, so they match the timestamps the server stores, and the server is still the authority."

*Demonstrate (10 seconds):* in the phone's settings, turn off *Set automatically* for date and time and move the clock forward by ten minutes. Reopen the app: the timer and "Since" time still match the dashboard. *Say:* "My phone is now ten minutes ahead, and the timer is still right."

*Close (5 seconds):* "Why it matters: correctness first, then a good experience on top. The code is in `queries.ts` and the clock screen. Thank you."

**Trade-offs to mention only if asked:** the offset is measured at fetch time and refreshed with the query, and the half-round-trip assumption can be off by the network asymmetry, which is a fraction of a second here.
