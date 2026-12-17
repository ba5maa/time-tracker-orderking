import { useMemo, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { useCreateShift, useEmployees, useShifts, useUpdateShift } from '../api/queries';
import { Button, Card, cx, ErrorState, Modal, SelectField, Skeleton, TextField } from '../components/ui';
import { addDays, formatTime, fromLocalInput, startOfLocalWeek, toDateInput } from '../lib/format';
import type { Employee, Shift } from '../lib/types';

const errText = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong.');

type Dialog =
  | { kind: 'create'; employeeId: string; date: string }
  | { kind: 'edit'; shift: Shift }
  | null;

export function PlannerTab() {
  const [weekStart, setWeekStart] = useState(() => startOfLocalWeek(new Date()));
  const [dialog, setDialog] = useState<Dialog>(null);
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
  const rangeLabel = `${days[0]?.toLocaleDateString([], { day: 'numeric', month: 'short' })} – ${days[6]?.toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' })}`;
  const loading = employeesQ.isPending || shiftsQ.isPending;
  const error = employeesQ.error ?? shiftsQ.error;

  return (
    <Card className="p-0">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4">
        <p className="font-bold" aria-live="polite">{rangeLabel}</p>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" onClick={() => setWeekStart((w) => addDays(w, -7))} aria-label="Previous week">←</Button>
          <Button variant="secondary" size="sm" onClick={() => setWeekStart(startOfLocalWeek(new Date()))}>This week</Button>
          <Button variant="secondary" size="sm" onClick={() => setWeekStart((w) => addDays(w, 7))} aria-label="Next week">→</Button>
        </div>
      </div>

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
                        {emp.name}
                        <span className="block text-xs font-normal text-muted">{emp.weeklyTargetHours} h/week</span>
                      </th>
                      {days.map((d) => {
                        const date = toDateInput(d);
                        const cell = byCell.get(`${emp.id}|${date}`) ?? [];
                        return (
                          <td key={date} className={cx('group relative h-20 align-top px-1.5 py-1.5', date === todayKey && 'bg-brand-soft/40')}>
                            <div className="space-y-1">
                              {cell.map((s) => <ShiftChip key={s.id} shift={s} onClick={() => setDialog({ kind: 'edit', shift: s })} />)}
                            </div>
                            <button
                              onClick={() => setDialog({ kind: 'create', employeeId: emp.id, date })}
                              aria-label={`Add shift for ${emp.name} on ${date}`}
                              className="absolute bottom-1 right-1 grid size-6 place-items-center rounded-md text-muted opacity-0 transition hover:bg-brand-soft hover:text-brand focus:opacity-100 group-hover:opacity-100"
                            >+</button>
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
  return (
    <button
      onClick={onClick}
      title={shift.location || 'No location'}
      className={cx(
        'block w-full rounded-lg px-2 py-1 text-left text-xs font-semibold tabular-nums transition-colors',
        cancelled ? 'bg-line text-muted line-through' : 'bg-navy text-white hover:bg-navy-soft',
      )}
    >
      {formatTime(shift.plannedStart)}–{formatTime(shift.plannedEnd)}
      {shift.location && <span className="block truncate font-normal opacity-70">{shift.location}</span>}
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

  function toggleCancel() {
    if (!editing) return;
    const status = editing.status === 'cancelled' ? 'scheduled' : 'cancelled';
    update.mutate(
      { id: editing.id, status },
      {
        onSuccess: () => { toast.success(status === 'cancelled' ? 'Shift cancelled' : 'Shift restored'); onClose(); },
        onError: (err) => setError(errText(err)),
      },
    );
  }

  return (
    <Modal title={editing ? 'Edit shift' : 'New shift'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        <SelectField label="Employee" value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} disabled={!!editing}>
          <option value="">Select an employee</option>
          {employees.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </SelectField>
        <div className="grid gap-4 sm:grid-cols-3">
          <TextField label="Date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          <TextField label="Start" type="time" value={start} onChange={(e) => setStart(e.target.value)} />
          <TextField label="End" type="time" value={end} onChange={(e) => setEnd(e.target.value)} />
        </div>
        {overnight && <p className="-mt-2 text-xs text-muted">The shift ends after midnight, on the next day.</p>}
        <TextField label="Location" value={location} maxLength={200} placeholder="e.g. Cairo - Maadi Branch" onChange={(e) => setLocation(e.target.value)} />
        <div className="flex flex-wrap items-center justify-between gap-2">
          {editing ? (
            <Button type="button" variant="danger" onClick={toggleCancel} disabled={busy}>
              {editing.status === 'cancelled' ? 'Restore shift' : 'Cancel shift'}
            </Button>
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
