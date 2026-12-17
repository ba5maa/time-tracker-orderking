import type { ReactNode } from 'react';
import { useDashboard } from '../api/queries';
import { Card, ErrorState, EmptyState, PageHeader, Pill, Skeleton, Button } from '../components/ui';
import { formatTime } from '../lib/format';

function Kpi({ label, value, hint, accent }: { label: string; value: ReactNode; hint: string; accent: string }) {
  return (
    <Card className="relative overflow-hidden">
      <span className={`absolute inset-y-0 left-0 w-1 ${accent}`} aria-hidden />
      <p className="text-sm font-medium text-muted">{label}</p>
      <p className="mt-2 text-3xl font-bold tracking-tight tabular-nums">{value}</p>
      <p className="mt-1 text-xs text-muted">{hint}</p>
    </Card>
  );
}

export function DashboardPage() {
  const q = useDashboard();
  const d = q.data;

  return (
    <>
      <PageHeader
        title="Dashboard"
        subtitle="Live overview of today's attendance. Refreshes every 30 seconds."
        actions={
          <Button variant="secondary" size="sm" onClick={() => void q.refetch()} loading={q.isFetching && !q.isPending}>Refresh</Button>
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
                <Kpi label="Clocked in now" value={d.clockedInNow} hint="Employees currently on the clock" accent="bg-green-500" />
                <Kpi label="Hours this week" value={d.hoursThisWeek.toFixed(1)} hint="Paid hours, Monday to now (UTC)" accent="bg-blue-500" />
                <Kpi label="Overtime this week" value={`${d.overtimeHoursThisWeek.toFixed(1)} h`} hint="Beyond planned shift time" accent="bg-brand" />
                <Kpi label="Late arrivals today" value={d.lateArrivalsToday} hint="More than 5 min after shift start" accent="bg-amber-500" />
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
              <ul className="divide-y divide-line">
                {d.clockedIn.map((p) => (
                  <li key={p.userId} className="flex items-center justify-between py-3">
                    <div>
                      <p className="font-semibold">{p.name}</p>
                      <p className="text-sm text-muted">Since {formatTime(p.since)}</p>
                    </div>
                    {p.onBreak ? <Pill tone="amber">On break</Pill> : <Pill tone="green">Working</Pill>}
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
