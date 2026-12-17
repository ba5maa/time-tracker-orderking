import type { ReactNode } from 'react';
import { useDashboard } from '../api/queries';
import { Avatar } from '../components/Avatar';
import { EmptyState, ErrorState, PanelCloseButton, Pill, SidePanel, Skeleton } from '../components/ui';
import { formatMinutes, formatTime } from '../lib/format';
import type { PersonRef } from '../lib/types';
import { usePanels } from './PanelsProvider';

export type KpiKind = 'late' | 'hours' | 'overtime' | 'clocked';

const COPY: Record<KpiKind, { title: string; explain: string }> = {
  late: { title: 'Late arrivals today', explain: 'Employees who clocked in more than 5 minutes after their shift started today.' },
  hours: { title: 'Hours this week', explain: 'Paid hours per employee, Monday to now (UTC), after break deductions. The line marks each weekly target.' },
  overtime: { title: 'Overtime this week', explain: 'Overtime is paid time beyond the shift’s planned paid time, or beyond 8 hours on a day without a shift.' },
  clocked: { title: 'Clocked in now', explain: 'Employees currently on the clock. Select one to see their day.' },
};

function PersonRow({ person, children, right }: { person: PersonRef; children?: ReactNode; right?: ReactNode }) {
  const { openTimeline } = usePanels();
  return (
    <li>
      <button
        onClick={() => openTimeline({ userId: person.userId, name: person.name, avatarUrl: person.avatarUrl })}
        className="flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left transition-colors hover:bg-canvas"
      >
        <Avatar name={person.name} src={person.avatarUrl} size="md" />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{person.name}</span>
          {children}
        </span>
        {right}
        <span aria-hidden className="text-muted">›</span>
      </button>
    </li>
  );
}

export function KpiPanel({ kind, onClose, closeOnEscape }: { kind: KpiKind; onClose: () => void; closeOnEscape: boolean }) {
  const q = useDashboard();
  const d = q.data;
  const { title, explain } = COPY[kind];
  const maxHours = Math.max(1, ...(d?.hoursByEmployee.map((p) => Math.max(p.hours, p.targetHours)) ?? [1]));

  let body: ReactNode;
  if (q.isError && !d) body = <ErrorState message={q.error.message} onRetry={() => void q.refetch()} />;
  else if (!d) body = <div className="space-y-3">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-12 w-full" />)}</div>;
  else if (kind === 'late')
    body = d.lateToday.length === 0 ? <EmptyState title="Nobody was late today" message="Late arrivals appear here as employees clock in." /> : (
      <ul>{d.lateToday.map((p) => (
        <PersonRow key={p.entryId} person={p} right={<Pill tone="amber">{formatMinutes(p.lateMinutes)} late</Pill>}>
          <span className="block text-sm text-muted">Clocked in at {formatTime(p.clockIn)}</span>
        </PersonRow>
      ))}</ul>
    );
  else if (kind === 'hours')
    body = d.hoursByEmployee.length === 0 ? <EmptyState title="No hours yet" message="Hours appear once employees have worked this week." /> : (
      <ul>{d.hoursByEmployee.map((p) => (
        <PersonRow key={p.userId} person={p} right={<span className="font-semibold tabular-nums">{p.hours.toFixed(1)} h</span>}>
          <span className="relative mt-1.5 block h-2 rounded-full bg-line" role="img" aria-label={`${p.hours.toFixed(1)} of ${p.targetHours} hours target`}>
            <span className="absolute inset-y-0 left-0 rounded-full bg-blue-500" style={{ width: `${(p.hours / maxHours) * 100}%` }} />
            <span className="absolute -inset-y-0.5 w-0.5 bg-navy/60" style={{ left: `${(p.targetHours / maxHours) * 100}%` }} title={`Target ${p.targetHours} h`} />
          </span>
        </PersonRow>
      ))}</ul>
    );
  else if (kind === 'overtime')
    body = d.overtimeByEmployee.length === 0 ? <EmptyState title="No overtime this week" message="Nobody has worked beyond their planned time." /> : (
      <ul>{d.overtimeByEmployee.map((p) => (
        <PersonRow key={p.userId} person={p} right={<Pill tone="blue">+{p.hours.toFixed(1)} h</Pill>} />
      ))}</ul>
    );
  else
    body = d.clockedIn.length === 0 ? <EmptyState title="Nobody is clocked in" message="Employees appear here as soon as they clock in." /> : (
      <ul>{d.clockedIn.map((p) => (
        <PersonRow key={p.userId} person={p} right={p.onBreak ? <Pill tone="amber">On break</Pill> : <Pill tone="green">Working</Pill>}>
          <span className="block text-sm text-muted">Since {formatTime(p.since)}</span>
        </PersonRow>
      ))}</ul>
    );

  const total = kind === 'hours' && d ? ` · ${d.hoursThisWeek.toFixed(1)} h total` : '';
  return (
    <SidePanel title={title} onClose={onClose} level={1} closeOnEscape={closeOnEscape}>
      <header className="flex items-start gap-3 border-b border-line p-5">
        <PanelCloseButton onClose={onClose} />
        <div>
          <h2 className="text-lg font-bold">{title}<span className="text-sm font-medium text-muted">{total}</span></h2>
          <p className="mt-1 text-sm text-muted">{explain}</p>
        </div>
      </header>
      <div className="flex-1 overflow-y-auto p-3">{body}</div>
    </SidePanel>
  );
}
