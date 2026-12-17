import { Link } from 'expo-router';
import { useRef, useState } from 'react';
import { useAuth } from '../../auth/AuthContext';
import { AuthScreen, FormError, FormNotice } from '../../components/AuthScreen';
import { Button } from '../../components/Button';
import { Input, type InputHandle } from '../../components/Input';
import { Text } from '../../components/Text';
import { ApiError } from '../../lib/api';
import { isEmail } from '../../lib/validation';
import { colors } from '../../theme';

export default function LoginScreen() {
  const { signIn, notice, clearNotice } = useAuth();
  const passwordRef = useRef<InputHandle>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    const next = {
      ...(isEmail(email) ? {} : { email: 'Enter a valid email address' }),
      ...(password ? {} : { password: 'Enter your password' }),
    };
    setErrors(next);
    setFormError(null);
    if (Object.keys(next).length > 0) return;

    setBusy(true);
    clearNotice();
    try {
      await signIn(email.trim().toLowerCase(), password);
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'Could not sign in. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthScreen
      title="Welcome back"
      subtitle="Sign in to track your time."
      footer={
        <Text color={colors.muted}>
          New here? <Link href="/register" style={{ color: colors.primary, fontWeight: '600' }}>Create an account</Link>
        </Text>
      }
    >
      <FormNotice message={notice} />
      <FormError message={formError} />
      <Input
        label="Email" value={email} onChangeText={setEmail} error={errors.email}
        autoCapitalize="none" autoComplete="email" keyboardType="email-address" textContentType="emailAddress"
        returnKeyType="next" onSubmitEditing={() => passwordRef.current?.focus()}
      />
      <Input
        ref={passwordRef} label="Password" value={password} onChangeText={setPassword} error={errors.password}
        secureTextEntry autoComplete="current-password" textContentType="password"
        returnKeyType="go" onSubmitEditing={submit}
      />
      <Link href="/forgot-password" style={{ color: colors.primary, fontWeight: '600', alignSelf: 'flex-end' }}>
        Forgot password?
      </Link>
      <Button label="Sign in" onPress={submit} loading={busy} />
    </AuthScreen>
  );
}
