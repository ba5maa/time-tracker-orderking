import { Link } from 'expo-router';
import { useState } from 'react';
import { AuthScreen, FormError, FormNotice } from '../../components/AuthScreen';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { Text } from '../../components/Text';
import { ApiError, request } from '../../lib/api';
import { isEmail } from '../../lib/validation';
import { colors } from '../../theme';

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | null>(null);
  const [sentMessage, setSentMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setFormError(null);
    if (!isEmail(email)) {
      setError('Enter a valid email address');
      return;
    }
    setError(undefined);
    setBusy(true);
    try {
      const res = await request<{ message: string }>('/auth/forgot-password', {
        method: 'POST',
        body: { email: email.trim().toLowerCase() },
        public: true,
      });
      setSentMessage(res.message);
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'Could not send the reset email. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthScreen
      title="Reset your password"
      subtitle="We'll email you a link to choose a new one."
      footer={<Link href="/login" style={{ color: colors.primary, fontWeight: '600' }}>Back to sign in</Link>}
    >
      {sentMessage ? (
        <>
          <FormNotice message={sentMessage} />
          <Text color={colors.muted}>Check your inbox (and spam folder), then follow the link to set a new password.</Text>
        </>
      ) : (
        <>
          <FormError message={formError} />
          <Input
            label="Email" value={email} onChangeText={setEmail} error={error}
            autoCapitalize="none" autoComplete="email" keyboardType="email-address" textContentType="emailAddress"
            returnKeyType="go" onSubmitEditing={submit}
          />
          <Button label="Send reset link" onPress={submit} loading={busy} />
        </>
      )}
    </AuthScreen>
  );
}
