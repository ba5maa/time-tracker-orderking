# Mobile app (Expo SDK 58 + React Native + TypeScript)

Employee time clock: clock in/out, breaks, shifts, history, profile. Talks only to the backend API
(never to Supabase directly), so no Supabase keys exist in the app. See the [root README](../README.md)
for the full setup and test credentials.

## Setup
1. Start the backend first (see `../backend/README.md`) and run `npm run seed` there.
2. `cd mobile && npm install` (Node 22.13 or newer; the `.npmrc` sets `legacy-peer-deps`, needed because of a web-only peer clash).
3. `cp .env.example .env` and set `EXPO_PUBLIC_API_URL` to an address **the phone can reach**:
   - Physical device / Expo Go: your computer's LAN IP, e.g. `http://192.168.1.20:3000` (same Wi-Fi).
   - Android emulator: `http://10.0.2.2:3000`; iOS simulator: `http://localhost:3000`.
4. `npx expo start`, then scan the QR code with Expo Go (or press `a` / `i` for an emulator).

Test login: `employee@orderking.test` / `Demo#Pass2026!` (created by the backend seed).

## Scripts
`npm start`, `npm run android`, `npm run ios`, `npm run lint`, `npm run typecheck`, `npx expo-doctor`.

## Screens
| Screen | What it does |
|---|---|
| Clock | Clock in/out, live timer, start/end break, live break-rule warnings, planned vs actual for today. |
| Shifts | Your shifts for the next 30 days. **Tap a shift** for its detail: a planned-day timeline (start, end, the break due after 6 hours, location) and, if you clocked in that day, planned vs actual. |
| History | Entries grouped by day or week. **Tap an entry** for its timeline (green work, amber breaks, overtime, late marker), break times, status badge and the correction note if a manager corrected it. |
| Login / Forgot password | "Forgot password" sends the reset email. The link opens a small web page (the dashboard's `/reset-password`) where the new password is chosen; then sign in again in the app. |
| Profile | Add, change or **remove your photo** (with a confirmation; initials are shown afterwards), edit your **name**, **change your password** (min. 8 characters; you stay signed in). Role and weekly target are read-only. |

## Structure
```
src/app/            Expo Router routes: (auth)/login|register|forgot-password, (tabs)/index|shifts|history|profile, shift/[id], entry/[id]
src/auth/           AuthContext: session restore, sign in/up/out, password change, auto-logout at token expiry
src/api/queries.ts  Typed React Query hooks for every endpoint the app uses
src/lib/            api client, secure session storage, formatting, grouping, live break-rule preview
src/components/     Design-system pieces (Text, Button, Card, Input, Skeleton, state views, badges, DayTimeline, Avatar)
src/theme.ts        Colour, spacing, radius and type tokens
```

## Behaviour worth knowing
- **Session**: the JWT is stored only in `expo-secure-store`. The app signs out automatically when the token
  expires (timer + re-check when the app returns to the foreground) and whenever the API answers 401.
  Cached data is cleared on sign-out so the next user never sees it.
- **Server clock**: `GET /time-entries/current` also returns `serverTime`. The live timer adds the measured
  offset to the phone's clock, so it always matches the timestamps the server records, even if the phone's
  clock is wrong. (`src/api/queries.ts`, used in `src/app/(tabs)/index.tsx`.)
- **Break rules**: the rules come from the API (`/break-rules`). The Clock screen previews them live (warning
  when a break is owed, notice shortly before one becomes required); the server remains authoritative and
  deducts any missing break from paid time.
- **Photos**: picked with `expo-image-picker`, resized to 512 px JPEG with `expo-image-manipulator`, then uploaded
  as a multipart file. If a photo cannot be loaded the avatar falls back to initials.
- Every screen has loading skeletons, an error state with retry, and an empty state. Lists support pull-to-refresh.

## Not included
Dark/light theme, push notifications and employee correction requests. See "Future work" in the root README.
