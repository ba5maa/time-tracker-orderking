import { useRef, useState } from 'react';
import { StyleSheet } from 'react-native';
import { useAuth } from '../../auth/AuthContext';
import { ApiError } from '../../lib/api';
import { MIN_PASSWORD } from '../../lib/validation';
import { spacing } from '../../theme';
import { FormError, FormNotice } from '../AuthScreen';
import { Button } from '../Button';
import { Card } from '../Card';
import { Input, type InputHandle } from '../Input';
import { Text } from '../Text';

export function ChangePasswordCard({ email }: { email: string }) {
  const { changePassword } = useAuth();
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const nextRef = useRef<InputHandle>(null);
  const confirmRef = useRef<InputHandle>(null);

  function validate(): string | null {
    if (!current) return 'Enter your current password.';
    if (next.length < MIN_PASSWORD) return `The new password must be at least ${MIN_PASSWORD} characters.`;
    if (next.length > 72) return 'The new password is too long (72 characters max).';
    if (next === current) return 'The new password must be different from the current one.';
    if (next !== confirm) return 'The new passwords do not match.';
    return null;
  }

  async function submit() {
    const problem = validate();
    setDone(false);
    if (problem) return setError(problem);
    setError(null);
    setBusy(true);
    try {
      await changePassword(email, current, next);
      setCurrent(''); setNext(''); setConfirm('');
      setOpen(false);
      setDone(true);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Could not change your password. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <Card style={styles.card}>
        <Text variant="heading">Password</Text>
        <FormNotice message={done ? 'Password changed. You are still signed in.' : null} />
        <Button label="Change password" variant="secondary" onPress={() => { setOpen(true); setDone(false); }} />
      </Card>
    );
  }
  return (
    <Card style={styles.card}>
      <Text variant="heading">Change password</Text>
      <Input label="Current password" value={current} onChangeText={setCurrent} secureTextEntry autoComplete="current-password" textContentType="password" returnKeyType="next" onSubmitEditing={() => nextRef.current?.focus()} />
      <Input ref={nextRef} label={`New password (min. ${MIN_PASSWORD} characters)`} value={next} onChangeText={setNext} secureTextEntry autoComplete="new-password" textContentType="newPassword" returnKeyType="next" onSubmitEditing={() => confirmRef.current?.focus()} />
      <Input ref={confirmRef} label="Confirm new password" value={confirm} onChangeText={setConfirm} secureTextEntry autoComplete="new-password" textContentType="newPassword" returnKeyType="done" onSubmitEditing={() => void submit()} />
      <FormError message={error} />
      <Button label="Update password" onPress={() => void submit()} loading={busy} />
      <Button label="Cancel" variant="ghost" onPress={() => { setOpen(false); setError(null); setCurrent(''); setNext(''); setConfirm(''); }} disabled={busy} />
    </Card>
  );
}

const styles = StyleSheet.create({ card: { gap: spacing.md } });
