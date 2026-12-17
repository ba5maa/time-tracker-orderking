import { useMemo, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { useCreateShift, useEmployees, useShifts, useUpdateShift } from '../api/queries';
import { Avatar } from '../components/Avatar';
import { usePanels } from '../panels/PanelsProvider';
import { Button, Card, cx, ErrorState, Modal, Pill, SelectField, Skeleton, TextField } from '../components/ui';
import { addDays, formatDate, formatTime, fromLocalInput, startOfLocalWeek, toDateInput } from '../lib/format';
import type { Employee, Shift } from '../lib/types';

const errText = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong.');

type Dialog =
  | { kind: 'create'; employeeId: string; date: string }
  | { kind: 'edit'; shift: Shift }
  | null;

export function PlannerTab() {
  const [weekStart, setWeekStart] = useState(() => startOfLocalWeek(new Date()));
  const [dialog, setDialog] = useState<Dialog>(null);
  const { openTimeline } = usePanels();
  const employeesQ = useEmployees();
  const from = weekStart.toISOString();
  const to = addDays(weekStart, 7).toISOString();
  const shiftsQ = useShifts(from, to);

  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)), [weekStart]);
  const staff = useMemo(() => (employeesQ.data ?? []).filter((p) => p.role === 'employee'), [employeesQ.data]);
  const byCell = useMemo(() => {
    const map = new Map<string, Shift[]>();
    for (const s of shiftsQ.data ?? []) {
      const key = `${s.userId}|${toDateInput(new Date(s.plannedStart))}`;
      map.set(key, [...(map.get(key) ?? []), s].sort((a, b) => a.plannedStart.localeCompare(b.plannedStart)));
    }
    return map;
  }, [shiftsQ.data]);

  const todayKey = toDateInput(new Date());
  // New shift defaults to today when it is in the visible week, otherwise the first day shown.
  const defaultDate = days.some((d) => toDateInput(d) === todayKey) ? todayKey : toDateInput(days[0] ?? new Date());
  const rangeLabel = `${days[0]?.toLocaleDateString([], { day: 'numeric', month: 'short' })} – ${days[6]?.toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' })}`;
  const loading = employeesQ.isPending || shiftsQ.isPending;
  const error = employeesQ.error ?? shiftsQ.error;

  return (
    <Card className="p-0">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4">
        <p className="font-bold" aria-live="polite">{rangeLabel}</p>
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={() => setDialog({ kind: 'create', employeeId: '', date: defaultDate })}>+ New shift</Button>
          <span className="mx-1 hidden h-6 w-px bg-line sm:block" aria-hidden />
          <Button variant="secondary" size="sm" onClick={() => setWeekStart((w) => addDays(w, -7))} aria-label="Previous week">←</Button>
          <Button variant="secondary" size="sm" onClick={() => setWeekStart(startOfLocalWeek(new Date()))}>This week</Button>
          <Button variant="secondary" size="sm" onClick={() => setWeekStart((w) => addDays(w, 7))} aria-label="Next week">→</Button>
        </div>
      </div>

      <p className="border-b border-line bg-canvas/60 px-4 py-2 text-xs text-muted">
        Click a shift to edit or cancel it. Use <span className="font-semibold text-navy">+</span> in any day to add one.
      </p>

      {error && !shiftsQ.data ? (
        <ErrorState message={errText(error)} onRetry={() => { void employeesQ.refetch(); void shiftsQ.refetch(); }} />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[64rem] table-fixed border-collapse text-sm">
            <thead>
              <tr className="border-b border-line text-xs uppercase tracking-wide text-muted">
                <th scope="col" className="sticky left-0 z-10 w-44 bg-surface px-4 py-3 text-left font-semibold">Employee</th>
                {days.map((d) => (
                  <th key={d.toISOString()} scope="col" className={cx('px-2 py-3 text-left font-semibold', toDateInput(d) === todayKey && 'text-brand')}>
                    {d.toLocaleDateString([], { weekday: 'short', day: 'numeric' })}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {loading
                ? Array.from({ length: 5 }, (_, i) => (
                    <tr key={i}><td colSpan={8} className="px-4 py-4"><Skeleton className="h-10 w-full" /></td></tr>
                  ))
                : staff.map((emp) => (
                    <tr key={emp.id}>
                      <th scope="row" className="sticky left-0 z-10 bg-surface px-4 py-3 text-left font-semibold">
                        <button onClick={() => openTimeline({ userId: emp.id, name: emp.name, avatarUrl: emp.avatarUrl })}
                          title="View timeline" className="flex items-center gap-2.5 rounded-lg text-left hover:text-brand">
                          <Avatar name={emp.name} src={emp.avatarUrl} size="sm" />
                          <span>{emp.name}<span className="block text-xs font-normal text-muted">{emp.weeklyTargetHours} h/week</span></span>
                        </button>
                      </th>
                      {days.map((d) => {
                        const date = toDateInput(d);
                        const cell = byCell.get(`${emp.id}|${date}`) ?? [];
                        return (
                          <td key={date} className={cx('h-20 align-top px-1.5 py-1.5', date === todayKey && 'bg-brand-soft/40')}>
                            <div className="space-y-1">
                              {cell.map((s) => <ShiftChip key={s.id} shift={s} onClick={() => setDialog({ kind: 'edit', shift: s })} />)}
                            </div>
                            <div className="mt-1 flex justify-end">
                              <button
                                onClick={() => setDialog({ kind: 'create', employeeId: emp.id, date })}
                                aria-label={`Add shift for ${emp.name} on ${date}`}
                                title="Add shift"
                                className="grid size-7 place-items-center rounded-md border border-dashed border-line bg-surface/80 text-base font-semibold leading-none text-muted transition hover:border-brand hover:bg-brand-soft hover:text-brand"
                              >+</button>
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
            </tbody>
          </table>
          {!loading && staff.length === 0 && <p className="p-8 text-center text-sm text-muted">No employees yet.</p>}
        </div>
      )}

      {dialog && <ShiftModal dialog={dialog} employees={staff} onClose={() => setDialog(null)} />}
    </Card>
  );
}

function ShiftChip({ shift, onClick }: { shift: Shift; onClick: () => void }) {
  const cancelled = shift.status === 'cancelled';
  const time = `${formatTime(shift.plannedStart)}–${formatTime(shift.plannedEnd)}`;
  return (
    <button
      onClick={onClick}
      title={`Edit shift${shift.location ? ' · ' + shift.location : ''}`}
      aria-label={`Edit shift ${time}${shift.location ? ', ' + shift.location : ''}${cancelled ? ', cancelled' : ''}`}
      className={cx(
        'block w-full cursor-pointer rounded-lg px-2 py-1 text-left text-xs tabular-nums transition',
        cancelled
          ? 'bg-line text-muted hover:bg-line/70'
          : 'bg-navy text-white hover:bg-navy-soft hover:ring-2 hover:ring-brand/60',
      )}
    >
      <span className={cx('block font-semibold', cancelled && 'line-through')}>{time}</span>
      {shift.location && <span className={cx('block truncate font-normal opacity-70', cancelled && 'line-through')}>{shift.location}</span>}
      {cancelled && <span className="mt-0.5 inline-block rounded-full bg-red-100 px-1.5 py-px text-[10px] font-bold uppercase tracking-wide text-red-800">Cancelled</span>}
    </button>
  );
}

function ShiftModal({ dialog, employees, onClose }: { dialog: NonNullable<Dialog>; employees: Employee[]; onClose: () => void }) {
  const create = useCreateShift();
  const update = useUpdateShift();
  const editing = dialog.kind === 'edit' ? dialog.shift : null;

  const initialDate = editing ? toDateInput(new Date(editing.plannedStart)) : dialog.kind === 'create' ? dialog.date : '';
  const hhmm = (iso: string) => new Date(iso).toTimeString().slice(0, 5);
  const [employeeId, setEmployeeId] = useState(editing?.userId ?? (dialog.kind === 'create' ? dialog.employeeId : ''));
  const [date, setDate] = useState(initialDate);
  const [start, setStart] = useState(editing ? hhmm(editing.plannedStart) : '08:00');
  const [end, setEnd] = useState(editing ? hhmm(editing.plannedEnd) : '16:00');
  const [location, setLocation] = useState(editing?.location ?? '');
  const [error, setError] = useState<string | null>(null);
  const [confirmingCancel, setConfirmingCancel] = useState(false);

  const overnight = end <= start;
  const busy = create.isPending || update.isPending;

  function times() {
    const plannedStart = fromLocalInput(`${date}T${start}`);
    const endDate = overnight ? toDateInput(addDays(new Date(`${date}T00:00`), 1)) : date; // past midnight -> next day
    return { plannedStart, plannedEnd: fromLocalInput(`${endDate}T${end}`) };
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!employeeId || !date || !start || !end) return setError('Fill in the employee, date and times.');
    const callbacks = {
      onSuccess: () => { toast.success(editing ? 'Shift updated' : 'Shift created'); onClose(); },
      onError: (err: unknown) => setError(errText(err)),
    };
    if (editing) update.mutate({ id: editing.id, ...times(), location: location.trim() }, callbacks);
    else create.mutate({ userId: employeeId, ...times(), location: location.trim() }, callbacks);
  }

  function applyCancelToggle() {
    if (!editing) return;
    const status = editing.status === 'cancelled' ? 'scheduled' : 'cancelled';
    update.mutate(
      { id: editing.id, status },
      {
        onSuccess: () => { toast.success(status === 'cancelled' ? 'Shift cancelled' : 'Shift restored'); onClose(); },
        onError: (err) => { setConfirmingCancel(false); setError(errText(err)); },
      },
    );
  }

  const employeeName = employees.find((p) => p.id === employeeId)?.name ?? 'this employee';

  if (editing && confirmingCancel) {
    return (
      <Modal title="Cancel this shift?" onClose={onClose}>
        <div className="space-y-4">
          <p className="text-sm">
            <span className="font-semibold">{employeeName}</span>'s shift on{' '}
            <span className="font-semibold">{formatDate(editing.plannedStart)}, {formatTime(editing.plannedStart)}–{formatTime(editing.plannedEnd)}</span>{' '}
            will be marked as cancelled. You can restore it later.
          </p>
          {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setConfirmingCancel(false)} disabled={busy}>Keep shift</Button>
            <Button className="bg-red-600 hover:bg-red-700" onClick={applyCancelToggle} loading={busy}>Yes, cancel shift</Button>
          </div>
        </div>
      </Modal>
    );
  }

  return (
    <Modal title={editing ? 'Edit shift' : 'New shift'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        {editing && editing.status === 'cancelled' && <p><Pill tone="red">Cancelled</Pill></p>}
        <SelectField label="Employee" value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} disabled={!!editing}>
          <option value="">Select an employee</option>
          {employees.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </SelectField>
        {editing && <p className="-mt-2 text-xs text-muted">To move a shift to someone else, cancel it and create a new one.</p>}
        <div className="grid gap-4 sm:grid-cols-3">
          <TextField label="Date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          <TextField label="Start" type="time" value={start} onChange={(e) => setStart(e.target.value)} />
          <TextField label="End" type="time" value={end} onChange={(e) => setEnd(e.target.value)} />
        </div>
        {overnight && <p className="-mt-2 text-xs text-muted">The shift ends after midnight, on the next day.</p>}
        <TextField label="Location" value={location} maxLength={200} placeholder="e.g. Cairo - Maadi Branch" onChange={(e) => setLocation(e.target.value)} />
        <div className="flex flex-wrap items-center justify-between gap-2">
          {editing ? (
            editing.status === 'cancelled' ? (
              <Button type="button" variant="secondary" onClick={applyCancelToggle} disabled={busy}>Restore shift</Button>
            ) : (
              <Button type="button" variant="danger" onClick={() => { setError(null); setConfirmingCancel(true); }} disabled={busy}>Cancel shift</Button>
            )
          ) : <span />}
          <div className="flex gap-2">
            <Button type="button" variant="secondary" onClick={onClose}>Close</Button>
            <Button type="submit" loading={busy}>{editing ? 'Save changes' : 'Create shift'}</Button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
