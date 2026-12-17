/**
 * Pure business rules for working time. No I/O, so they are easy to test.
 *
 * Policy:
 *  - Required break = the largest `required_break_minutes` among rules whose
 *    `min_work_minutes` is <= the gross time worked.
 *  - Paid time = gross time minus the break actually taken, but never less than the
 *    required break (a missing break is deducted automatically).
 *  - Overtime = paid time beyond the planned paid time. The planned paid time is the shift
 *    length minus its required break, or STANDARD_DAY_MINUTES when there is no shift.
 *  - Late = clock-in more than LATE_GRACE_MINUTES after the planned start.
 */
import type { BreakRow, BreakRule } from '../types.js';

export const STANDARD_DAY_MINUTES = 8 * 60;
export const LATE_GRACE_MINUTES = 5;

const MS_PER_MINUTE = 60_000;

export const minutesBetween = (from: Date, to: Date): number =>
  Math.max(0, Math.floor((to.getTime() - from.getTime()) / MS_PER_MINUTE));

export function requiredBreakMinutes(grossMinutes: number, rules: readonly BreakRule[]): number {
  return rules
    .filter((r) => grossMinutes >= r.min_work_minutes)
    .reduce((max, r) => Math.max(max, r.required_break_minutes), 0);
}

/** Total break time in minutes. A running break counts up to `end`. */
export function totalBreakMinutes(breaks: readonly BreakRow[], end: Date): number {
  return breaks.reduce((sum, b) => {
    const start = new Date(b.start_at);
    const stop = b.end_at ? new Date(b.end_at) : end;
    return sum + minutesBetween(start, stop);
  }, 0);
}

export interface EntryInput {
  clockIn: Date;
  clockOut: Date | null;
  breaks: readonly BreakRow[];
  shift: { plannedStart: Date; plannedEnd: Date } | null;
  rules: readonly BreakRule[];
  now: Date;
}

export interface EntryMetrics {
  grossMinutes: number;
  breakMinutes: number;
  requiredBreakMinutes: number;
  breakShortfallMinutes: number;
  paidMinutes: number;
  overtimeMinutes: number;
  lateMinutes: number;
}

export function computeEntryMetrics(input: EntryInput): EntryMetrics {
  const end = input.clockOut ?? input.now;
  const grossMinutes = minutesBetween(input.clockIn, end);
  const breakMinutes = totalBreakMinutes(input.breaks, end);
  const required = requiredBreakMinutes(grossMinutes, input.rules);
  const paidMinutes = Math.max(0, grossMinutes - Math.max(breakMinutes, required));

  let plannedPaid = STANDARD_DAY_MINUTES;
  let lateMinutes = 0;
  if (input.shift) {
    const span = minutesBetween(input.shift.plannedStart, input.shift.plannedEnd);
    plannedPaid = Math.max(0, span - requiredBreakMinutes(span, input.rules));
    const lateBy = minutesBetween(input.shift.plannedStart, input.clockIn);
    lateMinutes = lateBy > LATE_GRACE_MINUTES ? lateBy : 0;
  }

  return {
    grossMinutes,
    breakMinutes,
    requiredBreakMinutes: required,
    breakShortfallMinutes: Math.max(0, required - breakMinutes),
    paidMinutes,
    overtimeMinutes: Math.max(0, paidMinutes - plannedPaid),
    lateMinutes,
  };
}
