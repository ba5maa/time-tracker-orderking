/**
 * Demo data: 1 admin, 1 manager, 6 employees, 2 weeks of shifts and time entries
 * (with overtime, late arrivals, short breaks, pending / approved / corrected entries),
 * plus a week of upcoming shifts.
 *
 * Idempotent: re-running resets the shifts/entries of the seeded accounts only.
 * Never touches other users. Refuses to run in production.
 *
 *   npm run seed
 *   SEED_PASSWORD=... npm run seed     (override the demo password)
 */
import { randomUUID } from 'node:crypto';
import { env } from '../src/config/env.js';
import { supabaseAdmin } from '../src/lib/supabase.js';
import { buildReport } from '../src/services/reports.js';

if (env.NODE_ENV === 'production') {
  console.error('Refusing to seed demo data when NODE_ENV=production.');
  process.exit(1);
}

const PASSWORD = process.env.SEED_PASSWORD ?? 'Demo#Pass2026!';
const DOMAIN = 'orderking.test';
const CAIRO_UTC_OFFSET_HOURS = 2; // fixed offset; good enough for demo data
const DAY_MS = 86_400_000;
const MIN_MS = 60_000;
const PAST_DAYS = 14;
const UPCOMING_DAYS = 7;

// --- deterministic randomness, so every run produces the same history ---------------
function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(2026);
const between = (min: number, max: number) => min + rand() * (max - min);

// --- people ------------------------------------------------------------------------
type Role = 'admin' | 'manager' | 'employee';
interface Person {
  key: string;
  name: string;
  role: Role;
  weeklyHours: number;
  location: string;
  startHour: number; // usual local start; shifts are 8 h long
  latePct: number;
  overtimePct: number;
}

const PEOPLE: Person[] = [
  { key: 'admin', name: 'Hana Mostafa', role: 'admin', weeklyHours: 40, location: 'Head Office', startHour: 9, latePct: 0, overtimePct: 0 },
  { key: 'manager', name: 'Tamer Adel', role: 'manager', weeklyHours: 40, location: 'Head Office', startHour: 9, latePct: 0, overtimePct: 0 },
  { key: 'employee', name: 'Sara Hassan', role: 'employee', weeklyHours: 40, location: 'Cairo - Maadi Branch', startHour: 8, latePct: 0.15, overtimePct: 0.25 },
  { key: 'omar.farouk', name: 'Omar Farouk', role: 'employee', weeklyHours: 40, location: 'Cairo - Nasr City Branch', startHour: 8, latePct: 0.1, overtimePct: 0.4 },
  { key: 'mariam.nabil', name: 'Mariam Nabil', role: 'employee', weeklyHours: 40, location: 'Giza - Dokki Branch', startHour: 10, latePct: 0.35, overtimePct: 0.15 },
  { key: 'youssef.ibrahim', name: 'Youssef Ibrahim', role: 'employee', weeklyHours: 40, location: 'Cairo - Maadi Branch', startHour: 14, latePct: 0.2, overtimePct: 0.3 },
  { key: 'nour.elsayed', name: 'Nour El-Sayed', role: 'employee', weeklyHours: 30, location: 'Alexandria - Smouha Branch', startHour: 9, latePct: 0.05, overtimePct: 0.1 },
  { key: 'karim.mansour', name: 'Karim Mansour', role: 'employee', weeklyHours: 40, location: 'Giza - Dokki Branch', startHour: 8, latePct: 0.25, overtimePct: 0.35 },
];
const emailOf = (p: Person) => `${p.key}@${DOMAIN}`;
const employees = PEOPLE.filter((p) => p.role === 'employee');

const CORRECTION_NOTES = [
  'Forgot to clock out; adjusted to the end of the shift.',
  'Arrived on time but the app was offline; confirmed by the branch manager.',
  'Clock-in corrected after a badge reader fault.',
  'Overtime confirmed by the branch manager.',
];

// --- helpers -----------------------------------------------------------------------
const startOfTodayUtc = new Date(Math.floor(Date.now() / DAY_MS) * DAY_MS);
const dayOffset = (n: number) => new Date(startOfTodayUtc.getTime() + n * DAY_MS);
const isWorkday = (d: Date) => d.getUTCDay() <= 4; // Egypt: Sunday to Thursday
const localTime = (day: Date, hour: number) =>
  new Date(day.getTime() + (hour - CAIRO_UTC_OFFSET_HOURS) * 3_600_000);
const addMin = (d: Date, m: number) => new Date(d.getTime() + m * MIN_MS);
const round5 = (d: Date) => new Date(Math.round(d.getTime() / (5 * MIN_MS)) * 5 * MIN_MS);
const iso = (d: Date) => d.toISOString();

async function findUserByEmail(email: string) {
  for (let page = 1; page < 20; page++) {
    const { data, error } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const hit = data.users.find((u) => u.email === email);
    if (hit) return hit;
    if (data.users.length < 200) return null;
  }
  return null;
}

async function ensureAccount(p: Person): Promise<string> {
  const email = emailOf(p);
  let user = await findUserByEmail(email);
  if (user) {
    const { error } = await supabaseAdmin.auth.admin.updateUserById(user.id, {
      password: PASSWORD,
      email_confirm: true,
      user_metadata: { name: p.name },
    });
    if (error) throw error;
  } else {
    const { data, error } = await supabaseAdmin.auth.admin.createUser({
      email, password: PASSWORD, email_confirm: true, user_metadata: { name: p.name },
    });
    if (error || !data.user) throw error ?? new Error(`Could not create ${email}`);
    user = data.user;
  }
  // Service role: allowed to set role / target hours (the guard trigger only blocks end users).
  const { error } = await supabaseAdmin
    .from('profiles')
    .upsert({ id: user.id, name: p.name, role: p.role, weekly_target_hours: p.weeklyHours }, { onConflict: 'id' });
  if (error) throw error;
  return user.id;
}

async function insertChunks(table: string, rows: object[]) {
  for (let i = 0; i < rows.length; i += 500) {
    const { error } = await supabaseAdmin.from(table).insert(rows.slice(i, i + 500));
    if (error) throw new Error(`${table}: ${error.message}`);
  }
}

interface ShiftRow { id: string; user_id: string; planned_start: string; planned_end: string; location: string; status: 'scheduled' }
interface EntryRow {
  id: string; user_id: string; shift_id: string | null; clock_in: string; clock_out: string | null;
  status: 'pending' | 'approved' | 'corrected'; corrected_by: string | null; correction_note: string | null;
  approved_by: string | null; approved_at: string | null;
}
interface BreakRow { id: string; time_entry_id: string; start_at: string; end_at: string | null }

// --- main --------------------------------------------------------------------------
const ids = new Map<string, string>();
for (const p of PEOPLE) ids.set(p.key, await ensureAccount(p));
const adminId = ids.get('admin') as string;
const seededIds = [...ids.values()];

// Reset only the seeded accounts' data (breaks cascade from entries).
for (const table of ['time_entries', 'shifts']) {
  const { error } = await supabaseAdmin.from(table).delete().in('user_id', seededIds);
  if (error) throw error;
}

const shifts: ShiftRow[] = [];
const entries: EntryRow[] = [];
const breaks: BreakRow[] = [];

const newShift = (userId: string, p: Person, start: Date, end: Date): ShiftRow => {
  const row: ShiftRow = { id: randomUUID(), user_id: userId, planned_start: iso(start), planned_end: iso(end), location: p.location, status: 'scheduled' };
  shifts.push(row);
  return row;
};

function addBreak(entryId: string, clockIn: Date, clockOut: Date) {
  const grossMin = (clockOut.getTime() - clockIn.getTime()) / MIN_MS;
  const required = grossMin >= 540 ? 45 : grossMin >= 360 ? 30 : 0;
  if (required === 0) return;
  // Most people take the full break; some cut it short, which the reports flag.
  const duration = rand() < 0.8 ? required + Math.floor(between(0, 6)) : Math.floor(between(10, required - 5));
  const start = addMin(clockIn, Math.floor(between(200, 260)));
  breaks.push({ id: randomUUID(), time_entry_id: entryId, start_at: iso(start), end_at: iso(addMin(start, duration)) });
}

for (const p of PEOPLE) {
  const userId = ids.get(p.key) as string;

  // Past two weeks: shifts + completed entries.
  for (let off = -PAST_DAYS; off <= -1; off++) {
    const day = dayOffset(off);
    if (!isWorkday(day)) continue;
    const start = localTime(day, p.startHour);
    const end = localTime(day, p.startHour + 8);
    const shift = newShift(userId, p, start, end);
    if (p.role !== 'employee' || rand() < 0.04) continue; // staff don't clock; ~4% absences

    const late = rand() < p.latePct;
    const clockIn = late ? addMin(start, Math.floor(between(8, 43))) : addMin(start, Math.floor(between(-8, 4)));
    const overtime = rand() < p.overtimePct;
    const clockOut = overtime ? addMin(end, Math.floor(between(25, 130))) : addMin(end, Math.floor(between(-10, 8)));

    const old = off <= -5;
    const roll = rand();
    const status: EntryRow['status'] = old
      ? roll < 0.8 ? 'approved' : 'corrected'
      : roll < 0.7 ? 'pending' : 'approved';
    const entry: EntryRow = {
      id: randomUUID(), user_id: userId, shift_id: shift.id, clock_in: iso(clockIn), clock_out: iso(clockOut),
      status,
      corrected_by: status === 'corrected' ? adminId : null,
      correction_note: status === 'corrected' ? CORRECTION_NOTES[Math.floor(rand() * CORRECTION_NOTES.length)] ?? null : null,
      approved_by: status === 'approved' ? adminId : null,
      approved_at: status === 'approved' ? iso(addMin(clockOut, 60 * 20)) : null,
    };
    entries.push(entry);
    addBreak(entry.id, clockIn, clockOut);
  }

  // Today.
  const now = new Date();
  const todayLocalStart = localTime(startOfTodayUtc, p.startHour);
  if (p.key === 'employee') {
    // Demo account: a shift that is live right now, with no entry, so clocking in links to it.
    newShift(userId, p, round5(addMin(now, -60)), round5(addMin(now, 7 * 60)));
  } else if (p.key === 'omar.farouk' || p.key === 'mariam.nabil') {
    // Two colleagues are clocked in right now (Mariam late and currently on a break).
    const start = round5(addMin(now, -180));
    const shift = newShift(userId, p, start, round5(addMin(now, 5 * 60)));
    const clockIn = p.key === 'mariam.nabil' ? addMin(start, 22) : addMin(start, 1);
    const entry: EntryRow = {
      id: randomUUID(), user_id: userId, shift_id: shift.id, clock_in: iso(clockIn), clock_out: null,
      status: 'pending', corrected_by: null, correction_note: null, approved_by: null, approved_at: null,
    };
    entries.push(entry);
    if (p.key === 'mariam.nabil') {
      breaks.push({ id: randomUUID(), time_entry_id: entry.id, start_at: iso(addMin(now, -10)), end_at: null });
    }
  } else if (isWorkday(startOfTodayUtc)) {
    newShift(userId, p, todayLocalStart, addMin(todayLocalStart, 8 * 60));
  }

  // Upcoming week.
  for (let off = 1; off <= UPCOMING_DAYS; off++) {
    const day = dayOffset(off);
    if (!isWorkday(day)) continue;
    const swap = p.role === 'employee' && rand() < 0.15 ? 2 : 0; // occasional later shift
    newShift(userId, p, localTime(day, p.startHour + swap), localTime(day, p.startHour + swap + 8));
  }
}

await insertChunks('shifts', shifts);
await insertChunks('time_entries', entries);
await insertChunks('breaks', breaks);

// --- sanity report -----------------------------------------------------------------
const fmt = (d: Date) => d.toISOString().slice(0, 10);
const report = await buildReport({ from: fmt(dayOffset(-PAST_DAYS)), to: fmt(dayOffset(-1)), groupBy: 'week' });
console.log(`\nSeeded ${PEOPLE.length} accounts, ${shifts.length} shifts, ${entries.length} entries, ${breaks.length} breaks.`);
console.log(
  `Last ${PAST_DAYS} days: ${report.totals.entries} completed entries, ` +
    `${(report.totals.overtimeMinutes / 60).toFixed(1)} h overtime, ${report.totals.lateArrivals} late arrivals.`,
);
console.log('\nLogin credentials (same password for all):');
console.log(`  password : ${PASSWORD}`);
for (const p of PEOPLE) console.log(`  ${p.role.padEnd(8)} ${emailOf(p)}`);
console.log('\nMobile demo: employee@' + DOMAIN + '   Dashboard demo: admin@' + DOMAIN);
