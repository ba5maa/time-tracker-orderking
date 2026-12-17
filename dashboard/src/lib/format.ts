export const formatMinutes = (minutes: number): string => {
  const m = Math.max(0, Math.round(minutes));
  const h = Math.floor(m / 60);
  const rest = m % 60;
  if (h === 0) return `${rest}m`;
  return rest === 0 ? `${h}h` : `${h}h ${rest}m`;
};
export const formatHours = (minutes: number): string => (minutes / 60).toFixed(1);

export const formatTime = (iso: string): string =>
  new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
export const formatDate = (iso: string): string =>
  new Date(iso).toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });
export const formatDateTime = (iso: string): string => `${formatDate(iso)}, ${formatTime(iso)}`;

const pad = (n: number) => String(n).padStart(2, '0');

/** Local YYYY-MM-DD for <input type="date"> and as a stable day key. */
export const toDateInput = (d: Date): string => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/** ISO -> local "YYYY-MM-DDTHH:mm" for <input type="datetime-local">. */
export const toDateTimeInput = (iso: string): string => {
  const d = new Date(iso);
  return `${toDateInput(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
/** Local datetime-local / date+time value -> ISO (UTC). */
export const fromLocalInput = (value: string): string => new Date(value).toISOString();

export const startOfLocalDay = (d: Date): Date => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export const addDays = (d: Date, n: number): Date => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const startOfLocalWeek = (d: Date): Date => addDays(startOfLocalDay(d), -((d.getDay() + 6) % 7)); // Monday

export const initials = (name: string): string =>
  name.trim().split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase() ?? '').join('');
