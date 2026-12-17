import { badRequest } from '../lib/errors.js';
import { supabaseAdmin } from '../lib/supabase.js';
import type { TimeEntryRow } from '../types.js';
import { signAvatarPaths } from './avatars.js';
import { STAFF_ENTRY_SELECT, loadBreakRules } from './entries.js';
import { computeEntryMetrics } from './timeRules.js';

export type GroupBy = 'day' | 'week' | 'month';

const PAGE = 1000;
const MAX_PAGES = 50;
const DAY_MS = 86_400_000;

/** All periods are bucketed in UTC. */
export const isoDate = (d: Date): string => d.toISOString().slice(0, 10);

export function startOfWeekUtc(d: Date): Date {
  const day = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  return new Date(day.getTime() - ((day.getUTCDay() + 6) % 7) * DAY_MS); // Monday
}

export function periodKey(d: Date, groupBy: GroupBy): string {
  if (groupBy === 'month') return d.toISOString().slice(0, 7);
  if (groupBy === 'week') return isoDate(startOfWeekUtc(d));
  return isoDate(d);
}

/** Entries whose clock-in is in [fromIso, toIso), fetched page by page. */
export async function fetchEntries(opts: {
  fromIso: string;
  toIso: string;
  userId?: string | undefined;
  includeOpen: boolean;
}): Promise<TimeEntryRow[]> {
  const all: TimeEntryRow[] = [];
  for (let page = 0; page < MAX_PAGES; page++) {
    let q = supabaseAdmin
      .from('time_entries')
      .select(STAFF_ENTRY_SELECT)
      .gte('clock_in', opts.fromIso)
      .lt('clock_in', opts.toIso)
      .order('clock_in', { ascending: true })
      .order('id', { ascending: true })
      .range(page * PAGE, page * PAGE + PAGE - 1);
    if (opts.userId) q = q.eq('user_id', opts.userId);
    if (!opts.includeOpen) q = q.not('clock_out', 'is', null);
    const { data, error } = await q.returns<TimeEntryRow[]>();
    if (error) throw error;
    all.push(...data);
    if (data.length < PAGE) return all;
  }
  throw badRequest('Report is too large; choose a shorter range or a single employee');
}

export interface ReportRow {
  period: string;
  userId: string;
  employee: string;
  entries: number;
  paidMinutes: number;
  overtimeMinutes: number;
  breakMinutes: number;
  lateArrivals: number;
  lateMinutes: number;
}

export interface Report {
  groupBy: GroupBy;
  from: string;
  to: string;
  totals: Omit<ReportRow, 'period' | 'userId' | 'employee'>;
  rows: ReportRow[];
}

export async function buildReport(q: {
  from: string;
  to: string;
  groupBy: GroupBy;
  userId?: string | undefined;
}): Promise<Report> {
  const fromIso = `${q.from}T00:00:00.000Z`;
  const toIso = new Date(Date.parse(`${q.to}T00:00:00.000Z`) + DAY_MS).toISOString(); // inclusive end
  const [entries, rules] = await Promise.all([
    fetchEntries({ fromIso, toIso, userId: q.userId, includeOpen: false }),
    loadBreakRules(),
  ]);

  const rows = new Map<string, ReportRow>();
  const totals = { entries: 0, paidMinutes: 0, overtimeMinutes: 0, breakMinutes: 0, lateArrivals: 0, lateMinutes: 0 };
  const now = new Date();

  for (const e of entries) {
    const m = computeEntryMetrics({
      clockIn: new Date(e.clock_in),
      clockOut: e.clock_out ? new Date(e.clock_out) : null,
      breaks: e.breaks,
      shift: e.shift
        ? { plannedStart: new Date(e.shift.planned_start), plannedEnd: new Date(e.shift.planned_end) }
        : null,
      rules,
      now,
    });
    const period = periodKey(new Date(e.clock_in), q.groupBy);
    const key = `${period}|${e.user_id}`;
    const row =
      rows.get(key) ??
      ({
        period, userId: e.user_id, employee: e.employee?.name ?? 'Unknown',
        entries: 0, paidMinutes: 0, overtimeMinutes: 0, breakMinutes: 0, lateArrivals: 0, lateMinutes: 0,
      } satisfies ReportRow);
    for (const target of [row, totals]) {
      target.entries += 1;
      target.paidMinutes += m.paidMinutes;
      target.overtimeMinutes += m.overtimeMinutes;
      target.breakMinutes += m.breakMinutes;
      target.lateMinutes += m.lateMinutes;
      if (m.lateMinutes > 0) target.lateArrivals += 1;
    }
    rows.set(key, row);
  }

  return {
    groupBy: q.groupBy,
    from: q.from,
    to: q.to,
    totals,
    rows: [...rows.values()].sort(
      (a, b) => a.period.localeCompare(b.period) || a.employee.localeCompare(b.employee),
    ),
  };
}

interface Person {
  userId: string;
  name: string;
  avatarUrl: string | null;
}

export interface DashboardKpis {
  clockedInNow: number;
  clockedIn: (Person & { since: string; onBreak: boolean })[];
  hoursThisWeek: number;
  overtimeHoursThisWeek: number;
  lateArrivalsToday: number;
  /** Late arrivals today, most late first. */
  lateToday: (Person & { entryId: string; clockIn: string; lateMinutes: number })[];
  /** Paid hours per employee this week, highest first. */
  hoursByEmployee: (Person & { hours: number; targetHours: number })[];
  /** Overtime hours per employee this week, highest first. */
  overtimeByEmployee: (Person & { hours: number })[];
}

export async function buildDashboard(now = new Date()): Promise<DashboardKpis> {
  const weekStart = startOfWeekUtc(now);
  const today = isoDate(now);
  const [entries, rules] = await Promise.all([
    fetchEntries({
      fromIso: weekStart.toISOString(),
      toIso: new Date(now.getTime() + DAY_MS).toISOString(),
      includeOpen: true,
    }),
    loadBreakRules(),
  ]);

  let paid = 0;
  let overtime = 0;
  let lateToday = 0;
  const clockedIn: DashboardKpis['clockedIn'] = [];
  const lateList: DashboardKpis['lateToday'] = [];
  const perPerson = new Map<string, Person & { paid: number; overtime: number; target: number }>();
  const avatars = await signAvatarPaths(entries.map((e) => e.employee?.avatar_path));
  const person = (e: (typeof entries)[number]): Person => ({
    userId: e.user_id,
    name: e.employee?.name ?? 'Unknown',
    avatarUrl: (e.employee?.avatar_path && avatars.get(e.employee.avatar_path)) || null,
  });
  for (const e of entries) {
    const m = computeEntryMetrics({
      clockIn: new Date(e.clock_in),
      clockOut: e.clock_out ? new Date(e.clock_out) : null,
      breaks: e.breaks,
      shift: e.shift
        ? { plannedStart: new Date(e.shift.planned_start), plannedEnd: new Date(e.shift.planned_end) }
        : null,
      rules,
      now,
    });
    paid += m.paidMinutes;
    overtime += m.overtimeMinutes;
    const acc = perPerson.get(e.user_id) ?? { ...person(e), paid: 0, overtime: 0, target: e.employee?.weekly_target_hours ?? 40 };
    acc.paid += m.paidMinutes;
    acc.overtime += m.overtimeMinutes;
    perPerson.set(e.user_id, acc);
    if (m.lateMinutes > 0 && e.clock_in.slice(0, 10) === today) {
      lateToday += 1;
      lateList.push({ ...person(e), entryId: e.id, clockIn: e.clock_in, lateMinutes: m.lateMinutes });
    }
    if (!e.clock_out) {
      clockedIn.push({
        ...person(e),
        since: e.clock_in,
        onBreak: e.breaks.some((b) => b.end_at === null),
      });
    }
  }
  const hours = (min: number) => Math.round((min / 60) * 100) / 100;
  return {
    clockedInNow: clockedIn.length,
    clockedIn,
    hoursThisWeek: hours(paid),
    overtimeHoursThisWeek: hours(overtime),
    lateArrivalsToday: lateToday,
    lateToday: lateList.sort((a, b) => b.lateMinutes - a.lateMinutes),
    hoursByEmployee: [...perPerson.values()]
      .map(({ paid, overtime: _o, target, ...p }) => ({ ...p, hours: hours(paid), targetHours: target }))
      .sort((a, b) => b.hours - a.hours),
    overtimeByEmployee: [...perPerson.values()]
      .filter((p) => p.overtime > 0)
      .map(({ paid: _p, overtime, target: _t, ...p }) => ({ ...p, hours: hours(overtime) }))
      .sort((a, b) => b.hours - a.hours),
  };
}
