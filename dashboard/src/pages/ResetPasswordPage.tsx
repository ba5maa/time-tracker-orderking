import { useState, type FormEvent } from 'react';
import { api } from '../lib/api';
import { Button, TextField } from '../components/ui';

const MIN_PASSWORD = 8;

/** Reads the one-time token from the emailed link (`#access_token=...&type=recovery`) and removes it from the address bar. */
function readRecoveryToken(): { token: string | null; problem: string | null } {
  const params = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  const token = params.get('access_token');
  const type = params.get('type');
  const linkError = params.get('error_description') ?? params.get('error');
  window.history.replaceState(null, '', window.location.pathname); // keep the token out of history and screenshots
  if (linkError) return { token: null, problem: 'This reset link is invalid or has expired. Request a new one.' };
  if (!token || type !== 'recovery') return { token: null, problem: 'Open the reset link from your email to choose a new password.' };
  return { token, problem: null };
}

/** Public page: no dashboard login needed, so employees who forgot their password can finish the reset too. */
export function ResetPasswordPage() {
  const [{ token, problem }] = useState(readRecoveryToken);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < MIN_PASSWORD) return setError(`The password must be at least ${MIN_PASSWORD} characters.`);
    if (password !== confirm) return setError('The passwords do not match.');
    if (!token) return;
    setBusy(true);
    try {
      await api('/auth/reset-password', { method: 'POST', body: { accessToken: token, newPassword: password } });
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reset your password.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-screen place-items-center p-4">
      <div className="w-full max-w-sm space-y-5 rounded-2xl border border-line bg-surface p-8 shadow-sm">
        <div className="space-y-3">
          <span className="grid size-12 place-items-center rounded-2xl bg-navy text-lg font-bold text-white">T</span>
          <h1 className="text-2xl font-bold tracking-tight">Choose a new password</h1>
        </div>

        {done ? (
          <div className="space-y-4" role="status">
            <p className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">Your password was updated.</p>
            <p className="text-sm text-muted">Sign in with your new password in the mobile app, or on the dashboard if you are a manager or admin.</p>
            <a href="/login" className="block rounded-lg bg-brand px-4 py-2.5 text-center text-sm font-semibold text-white hover:bg-brand-dark">Go to sign in</a>
          </div>
        ) : problem ? (
          <div className="space-y-4">
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{problem}</p>
            <a href="/login" className="block text-center text-sm font-semibold text-brand hover:underline">Back to sign in</a>
          </div>
        ) : (
          <form onSubmit={(e) => void submit(e)} className="space-y-4" noValidate>
            {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
            <TextField label={`New password (min. ${MIN_PASSWORD} characters)`} type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            <TextField label="Confirm new password" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
            <Button type="submit" loading={busy} className="w-full">Update password</Button>
          </form>
        )}
      </div>
    </div>
  );
}
