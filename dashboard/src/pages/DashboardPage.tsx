import type { ReactNode } from 'react';
import { useDashboard } from '../api/queries';
import { Avatar } from '../components/Avatar';
import { Card, ErrorState, EmptyState, PageHeader, Pill, RefreshButton, Skeleton } from '../components/ui';
import { usePanels } from '../panels/PanelsProvider';
import type { KpiKind } from '../panels/KpiPanel';
import { formatTime } from '../lib/format';

function Kpi({ label, value, hint, accent, onOpen }: { label: string; value: ReactNode; hint: string; accent: string; onOpen: () => void }) {
  return (
    <button
      onClick={onOpen}
      aria-label={`${label}: view details`}
      className="relative block w-full overflow-hidden rounded-2xl border border-line bg-surface p-5 text-left shadow-sm transition hover:border-navy/30 hover:shadow-md focus-visible:outline-2 focus-visible:outline-brand"
    >
      <span className={`absolute inset-y-0 left-0 w-1 ${accent}`} aria-hidden />
      <p className="flex items-center justify-between text-sm font-medium text-muted">{label}<span aria-hidden>›</span></p>
      <p className="mt-2 text-3xl font-bold tracking-tight tabular-nums">{value}</p>
      <p className="mt-1 text-xs text-muted">{hint}</p>
    </button>
  );
}

export function DashboardPage() {
  const q = useDashboard();
  const d = q.data;
  const { openKpi, openTimeline } = usePanels();
  const open = (k: KpiKind) => () => openKpi(k);

  return (
    <>
      <PageHeader
        title="Dashboard"
        subtitle="Live overview of today's attendance. Refreshes every 30 seconds."
        actions={
          <RefreshButton onClick={() => void q.refetch()} loading={q.isFetching} label="Refresh dashboard" />
        }
      />

      {q.isError && !d ? (
        <Card><ErrorState message={q.error.message} onRetry={() => void q.refetch()} /></Card>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {q.isPending || !d ? (
              Array.from({ length: 4 }, (_, i) => (
                <Card key={i}><Skeleton className="h-4 w-24" /><Skeleton className="mt-3 h-9 w-20" /><Skeleton className="mt-2 h-3 w-32" /></Card>
              ))
            ) : (
              <>
                <Kpi label="Clocked in now" value={d.clockedInNow} hint="Employees currently on the clock" accent="bg-green-500" onOpen={open('clocked')} />
                <Kpi label="Hours this week" value={d.hoursThisWeek.toFixed(1)} hint="Paid hours, Monday to now (UTC)" accent="bg-blue-500" onOpen={open('hours')} />
                <Kpi label="Overtime this week" value={`${d.overtimeHoursThisWeek.toFixed(1)} h`} hint="Beyond planned shift time" accent="bg-brand" onOpen={open('overtime')} />
                <Kpi label="Late arrivals today" value={d.lateArrivalsToday} hint="More than 5 min after shift start" accent="bg-amber-500" onOpen={open('late')} />
              </>
            )}
          </div>

          <Card className="mt-6">
            <h2 className="mb-3 text-lg font-bold">Who is clocked in</h2>
            {q.isPending || !d ? (
              <div className="space-y-3">{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
            ) : d.clockedIn.length === 0 ? (
              <EmptyState title="Nobody is clocked in" message="Employees appear here as soon as they clock in from the mobile app." />
            ) : (
              <ul className="-mx-2 divide-y divide-line">
                {d.clockedIn.map((p) => (
                  <li key={p.userId}>
                    <button
                      onClick={() => openTimeline({ userId: p.userId, name: p.name, avatarUrl: p.avatarUrl })}
                      className="flex w-full items-center gap-3 rounded-xl px-2 py-3 text-left transition-colors hover:bg-canvas"
                    >
                      <Avatar name={p.name} src={p.avatarUrl} size="md" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">{p.name}</span>
                        <span className="block text-sm text-muted">Since {formatTime(p.since)}</span>
                      </span>
                      {p.onBreak ? <Pill tone="amber">On break</Pill> : <Pill tone="green">Working</Pill>}
                      <span aria-hidden className="text-muted">›</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </>
      )}
    </>
  );
}
