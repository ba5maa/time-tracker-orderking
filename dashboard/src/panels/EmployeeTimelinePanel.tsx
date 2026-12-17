import { useEffect, useMemo, useState } from 'react';
import { useDayEntries, useDayShifts, useEmployees } from '../api/queries';
import { Avatar } from '../components/Avatar';
import { Card, ErrorState, PanelCloseButton, Pill, SidePanel, Skeleton, StatusBadge, cx } from '../components/ui';
import { addDays, formatDate, formatMinutes, formatTime, toDateInput } from '../lib/format';
import type { Shift, TimeEntry } from '../lib/types';
import type { TimelineTarget } from './PanelsProvider';

const HOUR = 3_600_000;
const MIN = 60_000;

/** Ticking clock so a live entry grows while the panel is open. */
function useNow(intervalMs = 30_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

function parseDay(date: string): Date {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, d);
}

export function EmployeeTimelinePanel({ target, onClose, canGoBack }: { target: TimelineTarget; onClose: () => void; canGoBack: boolean }) {
  const [date, setDate] = useState(target.date ?? toDateInput(new Date()));
  const day = parseDay(date);
  const from = day.toISOString();
  const to = addDays(day, 1).toISOString();
  const isToday = date === toDateInput(new Date());

  const employees = useEmployees();
  const person = employees.data?.find((p) => p.id === target.userId);
  const name = person?.name ?? target.name ?? 'Employee';
  const avatarUrl = person?.avatarUrl ?? target.avatarUrl ?? null;

  const entriesQ = useDayEntries(target.userId, from, to);
  const shiftsQ = useDayShifts(target.userId, from, to);
  const now = useNow();

  const entries = useMemo(() => [...(entriesQ.data ?? [])].sort((a, b) => a.clockIn.localeCompare(b.clockIn)), [entriesQ.data]);
  const shifts = useMemo(() => (shiftsQ.data ?? []).filter((s) => s.status !== 'cancelled'), [shiftsQ.data]);
  const loading = entriesQ.isPending || shiftsQ.isPending;
  const failed = entriesQ.isError || shiftsQ.isError;

  const shiftDay = (n: number) => setDate(toDateInput(addDays(day, n)));
  const retry = () => { void entriesQ.refetch(); void shiftsQ.refetch(); };

  return (
    <SidePanel title={`${name} timeline`} onClose={onClose} level={2}>
      <header className="border-b border-line p-5">
        <div className="flex items-center gap-3">
          <PanelCloseButton onClose={onClose} back={canGoBack} />
          <Avatar name={name} src={avatarUrl} size="lg" />
          <div className="min-w-0">
            <h2 className="truncate text-lg font-bold">{name}</h2>
            <p className="text-sm text-muted">{person ? `${person.weeklyTargetHours} h/week · ` : ''}<span className="capitalize">{person?.role ?? 'employee'}</span></p>
          </div>
        </div>
        <div className="mt-4 flex items-center justify-between gap-2">
          <button onClick={() => shiftDay(-1)} aria-label="Previous day" className="grid size-9 place-items-center rounded-lg border border-line hover:bg-canvas">←</button>
          <div className="text-center">
            <p className="font-semibold">{formatDate(day.toISOString())}{isToday && <span className="ml-2 align-middle"><Pill tone="blue">Today</Pill></span>}</p>
            {!isToday && <button onClick={() => setDate(toDateInput(new Date()))} className="text-xs font-semibold text-brand hover:underline">Jump to today</button>}
          </div>
          <button onClick={() => shiftDay(1)} aria-label="Next day" className="grid size-9 place-items-center rounded-lg border border-line hover:bg-canvas">→</button>
        </div>
      </header>

      <div className="flex-1 space-y-4 overflow-y-auto p-5">
        {failed && !entriesQ.data ? (
          <ErrorState message="The timeline could not be loaded." onRetry={retry} />
        ) : loading ? (
          <div className="space-y-3"><Skeleton className="h-16 w-full" /><Skeleton className="h-4 w-2/3" /><Skeleton className="h-32 w-full" /></div>
        ) : (
          <>
            <DayBar day={day} entries={entries} shifts={shifts} now={now} />
            <Legend />
            {shifts.length > 0 && (
              <p className="text-sm text-muted">
                Planned: {shifts.map((s) => `${formatTime(s.plannedStart)}–${formatTime(s.plannedEnd)}${s.location ? ` · ${s.location}` : ''}`).join(', ')}
              </p>
            )}
            {entries.length === 0 ? (
              <Card className="text-center">
                <p className="font-semibold">{shifts.length > 0 && day.getTime() < Date.now() ? 'Scheduled but no clock-in' : 'No time recorded'}</p>
                <p className="mt-1 text-sm text-muted">{shifts.length > 0 ? 'No time entry exists for this planned shift on this day.' : 'No shift or time entry on this day.'}</p>
              </Card>
            ) : (
              entries.map((e) => <EntryDetails key={e.id} entry={e} now={now} />)
            )}
          </>
        )}
      </div>
    </SidePanel>
  );
}

/* ---------- Day bar ---------- */

function DayBar({ day, entries, shifts, now }: { day: Date; entries: TimeEntry[]; shifts: Shift[]; now: number }) {
  const t0 = day.getTime();
  const times: number[] = [];
  for (const s of shifts) times.push(Date.parse(s.plannedStart), Date.parse(s.plannedEnd));
  for (const e of entries) {
    times.push(Date.parse(e.clockIn), e.clockOut ? Date.parse(e.clockOut) : now);
    for (const b of e.breaks) times.push(Date.parse(b.startAt));
  }
  // Show 06:00-22:00 at least; widen to the hour around anything outside it (overnight shifts run past midnight).
  const lo = Math.max(t0, Math.floor(Math.min(t0 + 6 * HOUR, ...times) / HOUR) * HOUR);
  const hi = Math.min(t0 + 32 * HOUR, Math.ceil(Math.max(t0 + 22 * HOUR, ...times) / HOUR) * HOUR);
  const span = hi - lo;
  const pct = (t: number) => Math.min(100, Math.max(0, ((t - lo) / span) * 100));
  const seg = (a: number, b: number) => ({ left: `${pct(a)}%`, width: `${Math.max(0.6, pct(b) - pct(a))}%` });

  const step = span > 18 * HOUR ? 4 : 2;
  const ticks: number[] = [];
  for (let t = Math.ceil(lo / HOUR) * HOUR; t <= hi; t += HOUR) {
    if (((t - t0) / HOUR) % step === 0) ticks.push(t);
  }

  const summary = [
    ...shifts.map((s) => `planned ${formatTime(s.plannedStart)} to ${formatTime(s.plannedEnd)}`),
    ...entries.map((e) => `worked ${formatTime(e.clockIn)} to ${e.clockOut ? formatTime(e.clockOut) : 'now'}`),
  ].join('; ') || 'nothing recorded';

  return (
    <div>
      <div role="img" aria-label={`Day timeline: ${summary}`} className="relative h-16 overflow-hidden rounded-lg bg-canvas">
        {ticks.map((t) => <span key={t} aria-hidden className="absolute inset-y-0 w-px bg-line" style={{ left: `${pct(t)}%` }} />)}
        {shifts.map((s) => (
          <span key={s.id} title={`Planned ${formatTime(s.plannedStart)}–${formatTime(s.plannedEnd)}`}
            className="absolute inset-y-1.5 rounded-md border-2 border-navy/70" style={seg(Date.parse(s.plannedStart), Date.parse(s.plannedEnd))} />
        ))}
        {entries.map((e) => {
          const start = Date.parse(e.clockIn);
          const end = e.clockOut ? Date.parse(e.clockOut) : now;
          const otStart = Math.max(start, end - e.metrics.overtimeMinutes * MIN);
          return (
            <span key={e.id}>
              <span title={`Worked ${formatTime(e.clockIn)}–${e.clockOut ? formatTime(e.clockOut) : 'now'}`}
                className="absolute inset-y-3.5 rounded bg-green-500" style={seg(start, end)} />
              {e.metrics.overtimeMinutes > 0 && (
                <span title={`Overtime ${formatMinutes(e.metrics.overtimeMinutes)}`}
                  className="absolute inset-y-3.5 rounded bg-blue-600" style={seg(otStart, end)} />
              )}
              {e.breaks.map((b) => (
                <span key={b.id} title={`Break ${formatTime(b.startAt)}–${b.endAt ? formatTime(b.endAt) : 'now'}`}
                  className="absolute inset-y-3.5 bg-amber-400" style={seg(Date.parse(b.startAt), b.endAt ? Date.parse(b.endAt) : now)} />
              ))}
              {e.metrics.lateMinutes > 0 && (
                <span title={`Late by ${formatMinutes(e.metrics.lateMinutes)}`} className="absolute inset-y-0 w-0.5 bg-red-600" style={{ left: `${pct(start)}%` }}>
                  <span className="absolute -left-1 top-0 size-2.5 rounded-full bg-red-600" />
                </span>
              )}
              {!e.clockOut && (
                <span title="Still clocked in" className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2" style={{ left: `${pct(end)}%` }}>
                  <span className="absolute inset-0 animate-ping rounded-full bg-green-500/70" />
                  <span className="absolute inset-0.5 rounded-full border-2 border-white bg-green-600" />
                </span>
              )}
            </span>
          );
        })}
      </div>
      <div aria-hidden className="relative mt-1 h-4 text-[11px] text-muted tabular-nums">
        {ticks.map((t) => {
          const h = Math.round((t - t0) / HOUR);
          return <span key={t} className="absolute -translate-x-1/2" style={{ left: `${pct(t)}%` }}>{String(h % 24).padStart(2, '0')}{h >= 24 ? '+1' : ''}</span>;
        })}
      </div>
    </div>
  );
}

function Legend() {
  const items = [
    ['Planned shift', 'border-2 border-navy/70'],
    ['Worked', 'bg-green-500'],
    ['Break', 'bg-amber-400'],
    ['Overtime', 'bg-blue-600'],
    ['Late arrival', 'bg-red-600'],
  ] as const;
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
      {items.map(([label, cls]) => (
        <li key={label} className="flex items-center gap-1.5"><span aria-hidden className={cx('inline-block h-2.5 w-4 rounded-sm', cls)} />{label}</li>
      ))}
    </ul>
  );
}

/* ---------- Entry details ---------- */

function EntryDetails({ entry: e, now }: { entry: TimeEntry; now: number }) {
  const m = e.metrics;
  const onBreak = e.breaks.some((b) => !b.endAt);
  const rows: [string, string][] = [
    ['Clock in', formatTime(e.clockIn)],
    ['Clock out', e.clockOut ? formatTime(e.clockOut) : 'Still clocked in'],
    ['Total paid', formatMinutes(m.paidMinutes)],
    ['Overtime', m.overtimeMinutes > 0 ? formatMinutes(m.overtimeMinutes) : 'None'],
  ];
  if (m.lateMinutes > 0) rows.splice(1, 0, ['Arrived late by', formatMinutes(m.lateMinutes)]);
  return (
    <Card className="space-y-3 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge status={e.status} />
        {e.isOpen ? (onBreak ? <Pill tone="amber">On break</Pill> : <Pill tone="green">Working now</Pill>) : <Pill tone="gray">Finished</Pill>}
        {e.shift?.location && <span className="text-xs text-muted">{e.shift.location}</span>}
      </div>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
        {rows.map(([k, v]) => (
          <div key={k}><dt className="text-xs text-muted">{k}</dt><dd className="font-semibold tabular-nums">{v}</dd></div>
        ))}
      </dl>
      <div>
        <p className="text-xs text-muted">Breaks ({formatMinutes(m.breakMinutes)} total)</p>
        {e.breaks.length === 0 ? (
          <p className="text-sm">No breaks taken{m.requiredBreakMinutes > 0 && !e.isOpen ? ` (${formatMinutes(m.requiredBreakMinutes)} deducted)` : ''}</p>
        ) : (
          <ul className="text-sm tabular-nums">
            {e.breaks.map((b) => (
              <li key={b.id}>{formatTime(b.startAt)}–{b.endAt ? formatTime(b.endAt) : 'now'} <span className="text-muted">({formatMinutes((( b.endAt ? Date.parse(b.endAt) : now) - Date.parse(b.startAt)) / MIN)})</span></li>
            ))}
          </ul>
        )}
        {m.breakShortfallMinutes > 0 && !e.isOpen && <p className="mt-1 text-xs text-red-700">Short by {formatMinutes(m.breakShortfallMinutes)}: deducted from paid time.</p>}
      </div>
      {e.correctionNote && (
        <p className="rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-900"><span className="font-semibold">Correction note: </span>{e.correctionNote}</p>
      )}
    </Card>
  );
}
