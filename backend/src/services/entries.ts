import { supabaseAdmin } from '../lib/supabase.js';
import type { BreakRule, TimeEntryRow } from '../types.js';
import { computeEntryMetrics } from './timeRules.js';

/** Embedded relations: breaks and the linked shift. `employee` is added for staff views. */
export const ENTRY_SELECT =
  'id, user_id, shift_id, clock_in, clock_out, status, corrected_by, correction_note, ' +
  'approved_by, approved_at, breaks(id, time_entry_id, start_at, end_at), ' +
  'shift:shifts(id, planned_start, planned_end, location)';
export const STAFF_ENTRY_SELECT =
  ENTRY_SELECT + ', employee:profiles!time_entries_user_id_fkey(id, name, avatar_path, weekly_target_hours)';

export async function loadBreakRules(): Promise<BreakRule[]> {
  const { data, error } = await supabaseAdmin
    .from('break_rules')
    .select('id, min_work_minutes, required_break_minutes')
    .order('min_work_minutes', { ascending: true })
    .returns<BreakRule[]>();
  if (error) throw error;
  return data;
}

export function toEntryApi(
  row: TimeEntryRow,
  rules: readonly BreakRule[],
  now = new Date(),
  avatars?: ReadonlyMap<string, string>,
) {
  const breaks = [...row.breaks].sort((a, b) => a.start_at.localeCompare(b.start_at));
  const metrics = computeEntryMetrics({
    clockIn: new Date(row.clock_in),
    clockOut: row.clock_out ? new Date(row.clock_out) : null,
    breaks,
    shift: row.shift
      ? { plannedStart: new Date(row.shift.planned_start), plannedEnd: new Date(row.shift.planned_end) }
      : null,
    rules,
    now,
  });
  return {
    id: row.id,
    userId: row.user_id,
    employee: row.employee
      ? {
          id: row.employee.id,
          name: row.employee.name,
          avatarUrl: (row.employee.avatar_path && avatars?.get(row.employee.avatar_path)) || null,
        }
      : undefined,
    shiftId: row.shift_id,
    clockIn: row.clock_in,
    clockOut: row.clock_out,
    status: row.status,
    correctedBy: row.corrected_by,
    correctionNote: row.correction_note,
    approvedBy: row.approved_by,
    approvedAt: row.approved_at,
    isOpen: row.clock_out === null,
    shift: row.shift
      ? {
          id: row.shift.id,
          plannedStart: row.shift.planned_start,
          plannedEnd: row.shift.planned_end,
          location: row.shift.location,
        }
      : null,
    breaks: breaks.map((b) => ({ id: b.id, startAt: b.start_at, endAt: b.end_at })),
    metrics,
  };
}

/** Postgres unique-violation, as surfaced by PostgREST. */
export const isUniqueViolation = (error: { code?: string } | null): boolean =>
  error?.code === '23505';
