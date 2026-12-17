import type { TimeEntry } from './types';
import { addDays, formatDate, localDayKey, startOfLocalWeek } from './format';

export interface EntryGroup {
  key: string;
  title: string;
  paidMinutes: number;
  overtimeMinutes: number;
  data: TimeEntry[];
}

function group(entries: readonly TimeEntry[], keyOf: (e: TimeEntry) => string, titleOf: (e: TimeEntry) => string): EntryGroup[] {
  const map = new Map<string, EntryGroup>();
  for (const e of entries) {
    const key = keyOf(e);
    const g = map.get(key) ?? { key, title: titleOf(e), paidMinutes: 0, overtimeMinutes: 0, data: [] };
    g.paidMinutes += e.metrics.paidMinutes;
    g.overtimeMinutes += e.metrics.overtimeMinutes;
    g.data.push(e);
    map.set(key, g);
  }
  return [...map.values()]; // input is newest-first, so groups stay newest-first
}

export const groupByDay = (entries: readonly TimeEntry[]): EntryGroup[] =>
  group(entries, (e) => localDayKey(e.clockIn), (e) => formatDate(e.clockIn));

export const groupByWeek = (entries: readonly TimeEntry[]): EntryGroup[] =>
  group(
    entries,
    (e) => localDayKey(startOfLocalWeek(new Date(e.clockIn)).toISOString()),
    (e) => {
      const start = startOfLocalWeek(new Date(e.clockIn));
      const fmt = (d: Date) => d.toLocaleDateString([], { day: 'numeric', month: 'short' });
      return `${fmt(start)} – ${fmt(addDays(start, 6))}`;
    },
  );
