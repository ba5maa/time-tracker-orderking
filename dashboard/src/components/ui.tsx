import { useEffect, useId, type ButtonHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type InputHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import type { EntryStatus } from '../lib/types';

export const cx = (...parts: (string | false | null | undefined)[]): string => parts.filter(Boolean).join(' ');

/* ---------- Button ---------- */
type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
const variants: Record<Variant, string> = {
  primary: 'bg-brand text-white hover:bg-brand-dark',
  secondary: 'bg-surface text-navy border border-line hover:bg-canvas',
  ghost: 'text-brand hover:bg-brand-soft',
  danger: 'bg-red-50 text-red-700 hover:bg-red-100',
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  loading?: boolean;
  size?: 'sm' | 'md';
}
export function Button({ variant = 'primary', size = 'md', loading, disabled, className, children, ...rest }: ButtonProps) {
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      aria-busy={loading}
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-55',
        size === 'sm' ? 'px-3 py-1.5 text-sm' : 'px-4 py-2.5 text-sm',
        variants[variant],
        className,
      )}
    >
      {loading && <Spinner />}
      {children}
    </button>
  );
}

export function Spinner({ className }: { className?: string }) {
  return <span aria-hidden className={cx('inline-block size-4 animate-spin rounded-full border-2 border-current border-t-transparent', className)} />;
}

/* ---------- Card / Skeleton ---------- */
export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cx('rounded-2xl border border-line bg-surface p-5 shadow-sm', className)}>{children}</div>;
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cx('animate-pulse rounded-md bg-line/70', className)} />;
}

/* ---------- Badges ---------- */
const statusTone: Record<EntryStatus, string> = {
  pending: 'bg-amber-100 text-amber-800',
  approved: 'bg-green-100 text-green-800',
  corrected: 'bg-blue-100 text-blue-800',
};
export function StatusBadge({ status }: { status: EntryStatus }) {
  return <span className={cx('rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize', statusTone[status])}>{status}</span>;
}

type Tone = 'amber' | 'blue' | 'red' | 'green' | 'gray';
const tones: Record<Tone, string> = {
  amber: 'bg-amber-100 text-amber-800',
  blue: 'bg-blue-100 text-blue-800',
  red: 'bg-red-100 text-red-800',
  green: 'bg-green-100 text-green-800',
  gray: 'bg-line text-muted',
};
export function Pill({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <span className={cx('rounded-full px-2 py-0.5 text-xs font-semibold', tones[tone])}>{children}</span>;
}

/* ---------- Form fields ---------- */
const fieldClass =
  'w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-navy placeholder:text-muted focus:border-navy focus:outline-none disabled:bg-canvas';

function Field({ label, error, children, htmlFor }: { label: string; error?: string | undefined; children: ReactNode; htmlFor: string }) {
  return (
    <div className="space-y-1">
      <label htmlFor={htmlFor} className="block text-xs font-semibold text-muted">{label}</label>
      {children}
      {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
    </div>
  );
}

interface FieldProps { label: string; error?: string | undefined }
export function TextField({ label, error, className, ...rest }: FieldProps & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return <Field label={label} error={error} htmlFor={id}><input id={id} {...rest} className={cx(fieldClass, className)} /></Field>;
}
export function SelectField({ label, error, className, children, ...rest }: FieldProps & SelectHTMLAttributes<HTMLSelectElement>) {
  const id = useId();
  return <Field label={label} error={error} htmlFor={id}><select id={id} {...rest} className={cx(fieldClass, className)}>{children}</select></Field>;
}
export function TextAreaField({ label, error, className, ...rest }: FieldProps & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = useId();
  return <Field label={label} error={error} htmlFor={id}><textarea id={id} {...rest} className={cx(fieldClass, 'min-h-24', className)} /></Field>;
}

/* ---------- Modal ---------- */
export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-navy/50 p-4 sm:items-center" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="w-full max-w-lg rounded-2xl bg-surface p-6 shadow-xl"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold">{title}</h2>
          <button onClick={onClose} aria-label="Close dialog" className="rounded-md px-2 py-1 text-xl leading-none text-muted hover:bg-canvas">×</button>
        </div>
        {children}
      </div>
    </div>
  );
}

/* ---------- States ---------- */
export function EmptyState({ title, message }: { title: string; message: string }) {
  return (
    <div className="flex flex-col items-center gap-1 py-14 text-center">
      <p className="font-semibold">{title}</p>
      <p className="max-w-sm text-sm text-muted">{message}</p>
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center gap-3 py-12 text-center">
      <p className="font-semibold text-red-700">Something went wrong</p>
      <p className="max-w-md text-sm text-muted">{message}</p>
      <Button variant="secondary" onClick={onRetry}>Try again</Button>
    </div>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/* ---------- Refresh icon button ---------- */
export function RefreshButton({ onClick, loading, label = 'Refresh' }: { onClick: () => void; loading: boolean; label?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      aria-busy={loading}
      className="grid size-9 place-items-center rounded-lg border border-line bg-surface text-navy transition-colors hover:bg-canvas"
    >
      <svg aria-hidden viewBox="0 0 24 24" className={cx('size-[18px]', loading && 'animate-spin')} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20 12a8 8 0 11-2.34-5.66M20 4v5h-5" />
      </svg>
    </button>
  );
}

/* ---------- Centered detail dialog ---------- */
export function SidePanel({
  title, onClose, children, level = 1, closeOnEscape = true,
}: { title: string; onClose: () => void; children: ReactNode; level?: number; closeOnEscape?: boolean }) {
  useEffect(() => {
    if (!closeOnEscape) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose, closeOnEscape]);

  return (
    <div className="fixed inset-0 grid place-items-center p-4" style={{ zIndex: 50 + level * 10 }}>
      <div className="absolute inset-0 bg-navy/40" onMouseDown={onClose} aria-hidden />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="relative flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl bg-surface shadow-2xl"
      >
        {children}
      </aside>
    </div>
  );
}

export function PanelCloseButton({ onClose, back }: { onClose: () => void; back?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClose}
      aria-label={back ? 'Back' : 'Close panel'}
      title={back ? 'Back' : 'Close'}
      className="grid size-9 shrink-0 place-items-center rounded-lg text-muted hover:bg-canvas hover:text-navy"
    >
      {back ? '←' : <span className="text-xl leading-none">×</span>}
    </button>
  );
}
