import { useMemo, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { useApproveEntry, useCorrectEntry, useEmployees, useEntries } from '../api/queries';
import { useAuth } from '../auth/AuthProvider';
import { Avatar } from '../components/Avatar';
import { usePanels } from '../panels/PanelsProvider';
import {
  Button, Card, EmptyState, ErrorState, Modal, PageHeader, Pill, SelectField, Skeleton, StatusBadge, TextAreaField, TextField,
} from '../components/ui';
import {
  addDays, formatDate, formatMinutes, formatTime, fromLocalInput, startOfLocalDay, toDateInput, toDateTimeInput,
} from '../lib/format';
import type { TimeEntry } from '../lib/types';

const errText = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong.');

export function TimeEntriesPage() {
  const { me } = useAuth();
  const employees = useEmployees();
  const [userId, setUserId] = useState('');
  const [status, setStatus] = useState('');
  const [from, setFrom] = useState(toDateInput(addDays(new Date(), -14)));
  const [to, setTo] = useState(toDateInput(new Date()));
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<TimeEntry | null>(null);

  const filters = useMemo(
    () => ({
      page,
      ...(userId && { userId }),
      ...(status && { status }),
      // Local-day boundaries, so "today" means the viewer's today.
      ...(from && { from: startOfLocalDay(new Date(`${from}T00:00`)).toISOString() }),
      ...(to && { to: addDays(new Date(`${to}T00:00`), 1).toISOString() }),
    }),
    [page, userId, status, from, to],
  );
  const q = useEntries(filters);
  const approve = useApproveEntry();
  const { openTimeline } = usePanels();

  const reset = <T,>(set: (v: T) => void) => (v: T) => { set(v); setPage(1); };
  const totalPages = q.data ? Math.max(1, Math.ceil(q.data.total / q.data.pageSize)) : 1;

  function onApprove(entry: TimeEntry) {
    approve.mutate(entry.id, {
      onSuccess: () => toast.success(`Approved ${entry.employee?.name ?? 'entry'}`),
      onError: (e) => toast.error(errText(e)),
    });
  }

  return (
    <>
      <PageHeader title="Time Entries" subtitle="Review, correct and approve recorded hours." />

      <Card className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <SelectField label="Employee" value={userId} onChange={(e) => reset(setUserId)(e.target.value)}>
          <option value="">All employees</option>
          {employees.data?.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </SelectField>
        <SelectField label="Status" value={status} onChange={(e) => reset(setStatus)(e.target.value)}>
          <option value="">All statuses</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="corrected">Corrected</option>
        </SelectField>
        <TextField label="From" type="date" value={from} max={to} onChange={(e) => reset(setFrom)(e.target.value)} />
        <TextField label="To" type="date" value={to} min={from} onChange={(e) => reset(setTo)(e.target.value)} />
      </Card>

      <Card className="p-0">
        {q.isError && !q.data ? (
          <ErrorState message={errText(q.error)} onRetry={() => void q.refetch()} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[56rem] text-left text-sm">
              <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
                <tr>
                  {['Employee', 'Date', 'In', 'Out', 'Break', 'Paid', 'Flags', 'Status', ''].map((h) => (
                    <th key={h} scope="col" className="px-4 py-3 font-semibold">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {q.isPending
                  ? Array.from({ length: 6 }, (_, i) => (
                      <tr key={i}>{Array.from({ length: 9 }, (_, j) => <td key={j} className="px-4 py-4"><Skeleton className="h-4 w-full" /></td>)}</tr>
                    ))
                  : q.data?.data.map((e) => (
                      <EntryRow key={e.id} entry={e} onOpen={() => openTimeline({ userId: e.userId, date: toDateInput(new Date(e.clockIn)), ...(e.employee && { name: e.employee.name, avatarUrl: e.employee.avatarUrl }) })} isOwn={e.userId === me?.id} onCorrect={() => setEditing(e)} onApprove={() => onApprove(e)} approving={approve.isPending && approve.variables === e.id} />
                    ))}
              </tbody>
            </table>
            {q.data?.data.length === 0 && <EmptyState title="No entries found" message="Try a wider date range or clear the filters." />}
          </div>
        )}
        {q.data && q.data.total > 0 && (
          <div className="flex items-center justify-between border-t border-line px-4 py-3 text-sm">
            <span className="text-muted">{q.data.total} entries · page {page} of {totalPages}</span>
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
              <Button variant="secondary" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>Next</Button>
            </div>
          </div>
        )}
      </Card>

      {editing && <CorrectModal entry={editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function EntryRow({ entry: e, isOwn, onOpen, onCorrect, onApprove, approving }: { entry: TimeEntry; isOwn: boolean; onOpen: () => void; onCorrect: () => void; onApprove: () => void; approving: boolean }) {
  const m = e.metrics;
  return (
    <tr className="cursor-pointer hover:bg-canvas/60" onClick={onOpen}>
      <td className="px-4 py-3 font-semibold">
        <button onClick={(ev) => { ev.stopPropagation(); onOpen(); }} title="View timeline" className="flex items-center gap-2.5 text-left hover:text-brand">
          <Avatar name={e.employee?.name ?? '?'} src={e.employee?.avatarUrl} size="sm" />
          {e.employee?.name ?? 'Unknown'}
        </button>
      </td>
      <td className="px-4 py-3 whitespace-nowrap">{formatDate(e.clockIn)}</td>
      <td className="px-4 py-3 tabular-nums">{formatTime(e.clockIn)}</td>
      <td className="px-4 py-3 tabular-nums">{e.clockOut ? formatTime(e.clockOut) : <Pill tone="green">Open</Pill>}</td>
      <td className="px-4 py-3 tabular-nums">{formatMinutes(m.breakMinutes)}</td>
      <td className="px-4 py-3 font-semibold tabular-nums">{formatMinutes(m.paidMinutes)}</td>
      <td className="px-4 py-3">
        <div className="flex flex-wrap gap-1">
          {m.overtimeMinutes > 0 && <Pill tone="blue">+{formatMinutes(m.overtimeMinutes)} OT</Pill>}
          {m.lateMinutes > 0 && <Pill tone="amber">Late {formatMinutes(m.lateMinutes)}</Pill>}
          {m.breakShortfallMinutes > 0 && !e.isOpen && <Pill tone="red">Short break</Pill>}
        </div>
      </td>
      <td className="px-4 py-3">
        <StatusBadge status={e.status} />
        {e.status === 'corrected' && e.correctionNote && <p className="mt-1 max-w-48 truncate text-xs text-muted" title={e.correctionNote}>{e.correctionNote}</p>}
      </td>
      <td className="px-4 py-3" onClick={(ev) => ev.stopPropagation()}>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" size="sm" onClick={onCorrect} disabled={isOwn} title={isOwn ? 'You cannot correct your own entry' : undefined}>Correct</Button>
          {e.status !== 'approved' && e.clockOut && (
            <Button size="sm" onClick={onApprove} loading={approving} disabled={isOwn} title={isOwn ? 'You cannot approve your own entry' : undefined}>Approve</Button>
          )}
        </div>
      </td>
    </tr>
  );
}

function CorrectModal({ entry, onClose }: { entry: TimeEntry; onClose: () => void }) {
  const correct = useCorrectEntry();
  const [clockIn, setClockIn] = useState(toDateTimeInput(entry.clockIn));
  const [clockOut, setClockOut] = useState(entry.clockOut ? toDateTimeInput(entry.clockOut) : '');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  function submit(ev: FormEvent) {
    ev.preventDefault();
    setError(null);
    if (!note.trim()) return setError('A correction note is required.');
    if (!clockIn) return setError('Clock-in time is required.');
    if (clockOut && new Date(clockOut) <= new Date(clockIn)) return setError('Clock-out must be after clock-in.');
    const changedIn = clockIn !== toDateTimeInput(entry.clockIn);
    const changedOut = clockOut !== (entry.clockOut ? toDateTimeInput(entry.clockOut) : '');
    if (!changedIn && !changedOut) return setError('Change the clock-in or clock-out time first.');

    correct.mutate(
      {
        id: entry.id,
        note: note.trim(),
        ...(changedIn && { clockIn: fromLocalInput(clockIn) }),
        ...(changedOut && clockOut && { clockOut: fromLocalInput(clockOut) }),
      },
      {
        onSuccess: () => { toast.success('Entry corrected'); onClose(); },
        onError: (e) => setError(errText(e)),
      },
    );
  }

  return (
    <Modal title={`Correct entry · ${entry.employee?.name ?? ''}`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Clock in" type="datetime-local" value={clockIn} onChange={(e) => setClockIn(e.target.value)} />
          <TextField label="Clock out" type="datetime-local" value={clockOut} onChange={(e) => setClockOut(e.target.value)} />
        </div>
        <TextAreaField label="Correction note (required)" value={note} maxLength={500} placeholder="Why is this being corrected?" onChange={(e) => setNote(e.target.value)} />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={correct.isPending}>Save correction</Button>
        </div>
      </form>
    </Modal>
  );
}
