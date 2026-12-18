import { useState, type FormEvent } from 'react';
import { useAuth } from '../auth/AuthProvider';
import { api } from '../lib/api';
import { Button, TextField } from '../components/ui';

export function LoginPage() {
  const { signIn, notice } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [resetInfo, setResetInfo] = useState<string | null>(null);

  async function forgot() {
    setError(null);
    setResetInfo(null);
    if (!email.trim()) return setError('Enter your email above first, then choose "Forgot password?".');
    try {
      await api('/auth/forgot-password', { method: 'POST', body: { email: email.trim().toLowerCase() } });
      setResetInfo('If that email is registered, a reset link has been sent.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send the reset email.');
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError('Enter your email and password.');
      return;
    }
    setBusy(true);
    try {
      await signIn(email.trim().toLowerCase(), password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not sign in.');
    } finally {
      setBusy(false);
    }
  }

  const message = error ?? notice;
  return (
    <div className="grid min-h-screen place-items-center p-4">
      <form onSubmit={(e) => void submit(e)} className="w-full max-w-sm space-y-5 rounded-2xl border border-line bg-surface p-8 shadow-sm" noValidate>
        <div className="space-y-3">
          <span className="grid size-12 place-items-center rounded-2xl bg-navy text-lg font-bold text-white">T</span>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Admin sign in</h1>
            <p className="text-sm text-muted">Managers and admins only.</p>
          </div>
        </div>
        {message && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{message}</p>}
        <TextField label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <TextField label="Password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        {resetInfo && <p role="status" className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">{resetInfo}</p>}
        <Button type="submit" loading={busy} className="w-full">Sign in</Button>
        <button type="button" onClick={() => void forgot()} className="block w-full text-center text-sm font-semibold text-brand hover:underline">Forgot password?</button>
      </form>
    </div>
  );
}
