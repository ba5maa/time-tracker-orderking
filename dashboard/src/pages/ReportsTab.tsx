import { useState } from 'react';
import { toast } from 'sonner';
import { exportReport, useEmployees, useReport, type ReportParams } from '../api/queries';
import { Button, Card, EmptyState, ErrorState, SelectField, Skeleton, TextField } from '../components/ui';
import { addDays, formatHours, toDateInput } from '../lib/format';
import type { GroupBy } from '../lib/types';

const errText = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong.');

/** Report periods are UTC dates (YYYY-MM-DD, or YYYY-MM for months). */
function periodLabel(period: string, groupBy: GroupBy): string {
  if (groupBy === 'month') {
    return new Date(`${period}-01T00:00:00Z`).toLocaleDateString([], { month: 'long', year: 'numeric', timeZone: 'UTC' });
  }
  const label = new Date(`${period}T00:00:00Z`).toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
  return groupBy === 'week' ? `Week of ${label}` : label;
}

export function ReportsTab() {
  const employees = useEmployees();
  const [from, setFrom] = useState(toDateInput(addDays(new Date(), -13)));
  const [to, setTo] = useState(toDateInput(new Date()));
  const [groupBy, setGroupBy] = useState<GroupBy>('week');
  const [userId, setUserId] = useState('');
  const [exporting, setExporting] = useState(false);

  const valid = !!from && !!to && to >= from;
  const params: ReportParams = { from, to, groupBy, ...(userId && { userId }) };
  const q = useReport(valid ? params : { ...params, to: from });
  const rows = q.data?.rows ?? [];

  async function onExport() {
    setExporting(true);
    try {
      const res = await exportReport(params);
      window.location.assign(res.url); // short-lived signed URL; the response forces a download
      toast.success(`Exported ${res.rows} rows`);
    } catch (e) {
      toast.error(errText(e));
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="space-y-4">
      <Card className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5 xl:items-end">
        <TextField label="From" type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} />
        <TextField label="To" type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} />
        <SelectField label="Group by" value={groupBy} onChange={(e) => setGroupBy(e.target.value as GroupBy)}>
          <option value="day">Day</option>
          <option value="week">Week</option>
          <option value="month">Month</option>
        </SelectField>
        <SelectField label="Employee" value={userId} onChange={(e) => setUserId(e.target.value)}>
          <option value="">All employees</option>
          {employees.data?.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </SelectField>
        <Button onClick={() => void onExport()} loading={exporting} disabled={!valid}>Export CSV</Button>
      </Card>

      {!valid && <p role="alert" className="text-sm text-red-700">"To" must be on or after "From".</p>}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {q.isPending || !q.data ? (
          Array.from({ length: 4 }, (_, i) => <Card key={i}><Skeleton className="h-4 w-20" /><Skeleton className="mt-3 h-8 w-16" /></Card>)
        ) : (
          [
            ['Paid hours', formatHours(q.data.totals.paidMinutes)],
            ['Overtime hours', formatHours(q.data.totals.overtimeMinutes)],
            ['Late arrivals', String(q.data.totals.lateArrivals)],
            ['Entries', String(q.data.totals.entries)],
          ].map(([label, value]) => (
            <Card key={label}>
              <p className="text-sm font-medium text-muted">{label}</p>
              <p className="mt-2 text-3xl font-bold tabular-nums">{value}</p>
            </Card>
          ))
        )}
      </div>

      <Card className="p-0">
        {q.isError && !q.data ? (
          <ErrorState message={errText(q.error)} onRetry={() => void q.refetch()} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[48rem] text-left text-sm">
              <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
                <tr>
                  {['Period', 'Employee', 'Entries', 'Paid h', 'Overtime h', 'Break min', 'Late', 'Late min'].map((h) => (
                    <th key={h} scope="col" className="px-4 py-3 font-semibold">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {q.isPending
                  ? Array.from({ length: 5 }, (_, i) => <tr key={i}>{Array.from({ length: 8 }, (_, j) => <td key={j} className="px-4 py-4"><Skeleton className="h-4 w-full" /></td>)}</tr>)
                  : rows.map((r) => (
                      <tr key={`${r.period}|${r.userId}`} className="hover:bg-canvas/60">
                        <td className="whitespace-nowrap px-4 py-3">{periodLabel(r.period, groupBy)}</td>
                        <td className="px-4 py-3 font-semibold">{r.employee}</td>
                        <td className="px-4 py-3 tabular-nums">{r.entries}</td>
                        <td className="px-4 py-3 font-semibold tabular-nums">{formatHours(r.paidMinutes)}</td>
                        <td className="px-4 py-3 tabular-nums">{formatHours(r.overtimeMinutes)}</td>
                        <td className="px-4 py-3 tabular-nums">{r.breakMinutes}</td>
                        <td className="px-4 py-3 tabular-nums">{r.lateArrivals}</td>
                        <td className="px-4 py-3 tabular-nums">{r.lateMinutes}</td>
                      </tr>
                    ))}
              </tbody>
            </table>
            {!q.isPending && rows.length === 0 && <EmptyState title="No data for this range" message="No completed time entries match these filters." />}
          </div>
        )}
        <p className="border-t border-line px-4 py-3 text-xs text-muted">Days, weeks (Monday start) and months are grouped in UTC.</p>
      </Card>
    </div>
  );
}
