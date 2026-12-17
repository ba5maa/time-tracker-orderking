import { describe, expect, it } from 'vitest';
import {
  computeEntryMetrics,
  requiredBreakMinutes,
  totalBreakMinutes,
} from '../src/services/timeRules.js';
import type { BreakRow, BreakRule } from '../src/types.js';

const rules: BreakRule[] = [
  { id: 'a', min_work_minutes: 360, required_break_minutes: 30 },
  { id: 'b', min_work_minutes: 540, required_break_minutes: 45 },
];
const at = (hhmm: string) => new Date(`2026-03-02T${hhmm}:00Z`);
const brk = (start: string, end: string | null): BreakRow => ({
  id: 'x',
  time_entry_id: 'e',
  start_at: at(start).toISOString(),
  end_at: end ? at(end).toISOString() : null,
});

describe('break rules', () => {
  it('requires no break under the first threshold', () => {
    expect(requiredBreakMinutes(359, rules)).toBe(0);
  });
  it('requires 30 min from 6h and 45 min from 9h', () => {
    expect(requiredBreakMinutes(360, rules)).toBe(30);
    expect(requiredBreakMinutes(539, rules)).toBe(30);
    expect(requiredBreakMinutes(540, rules)).toBe(45);
  });
  it('counts a running break up to the given end time', () => {
    expect(totalBreakMinutes([brk('12:00', '12:20'), brk('15:00', null)], at('15:10'))).toBe(30);
  });
  it('deducts a missing break from paid time and reports the shortfall', () => {
    const m = computeEntryMetrics({
      clockIn: at('08:00'), clockOut: at('16:00'), breaks: [brk('12:00', '12:10')],
      shift: null, rules, now: at('16:00'),
    });
    expect(m.grossMinutes).toBe(480);
    expect(m.breakShortfallMinutes).toBe(20);
    expect(m.paidMinutes).toBe(450); // 480 - required 30
  });
});

describe('overtime and lateness', () => {
  const shift = { plannedStart: at('08:00'), plannedEnd: at('16:00') }; // 8h span, 7.5h paid
  it('has no overtime when paid time matches the plan', () => {
    const m = computeEntryMetrics({
      clockIn: at('08:00'), clockOut: at('16:00'), breaks: [brk('12:00', '12:30')],
      shift, rules, now: at('16:00'),
    });
    expect(m.paidMinutes).toBe(450);
    expect(m.overtimeMinutes).toBe(0);
    expect(m.lateMinutes).toBe(0);
  });
  it('counts time beyond the planned paid time as overtime', () => {
    const m = computeEntryMetrics({
      clockIn: at('08:00'), clockOut: at('18:00'), breaks: [brk('12:00', '12:45')],
      shift, rules, now: at('18:00'),
    });
    expect(m.paidMinutes).toBe(555); // 600 - 45
    expect(m.overtimeMinutes).toBe(105); // 555 - 450
  });
  it('uses an 8h day when there is no shift', () => {
    const m = computeEntryMetrics({
      clockIn: at('08:00'), clockOut: at('17:00'), breaks: [brk('12:00', '12:45')],
      shift: null, rules, now: at('17:00'),
    });
    expect(m.paidMinutes).toBe(495);
    expect(m.overtimeMinutes).toBe(15);
  });
  it('ignores lateness inside the 5 minute grace period', () => {
    const base = { clockOut: at('16:00'), breaks: [], shift, rules, now: at('16:00') };
    expect(computeEntryMetrics({ ...base, clockIn: at('08:05') }).lateMinutes).toBe(0);
    expect(computeEntryMetrics({ ...base, clockIn: at('08:06') }).lateMinutes).toBe(6);
  });
});
