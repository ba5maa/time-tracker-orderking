import { Link } from 'expo-router';
import { useRef, useState } from 'react';
import { useAuth } from '../../auth/AuthContext';
import { AuthScreen, FormError } from '../../components/AuthScreen';
import { Button } from '../../components/Button';
import { Input, type InputHandle } from '../../components/Input';
import { Text } from '../../components/Text';
import { ApiError } from '../../lib/api';
import { MIN_PASSWORD, isEmail } from '../../lib/validation';
import { colors } from '../../theme';

type Errors = { name?: string; email?: string; password?: string };

export default function RegisterScreen() {
  const { register } = useAuth();
  const emailRef = useRef<InputHandle>(null);
  const passwordRef = useRef<InputHandle>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    const next: Errors = {
      ...(name.trim() ? {} : { name: 'Enter your name' }),
      ...(isEmail(email) ? {} : { email: 'Enter a valid email address' }),
      ...(password.length >= MIN_PASSWORD ? {} : { password: `Use at least ${MIN_PASSWORD} characters` }),
    };
    setErrors(next);
    setFormError(null);
    if (Object.keys(next).length > 0) return;

    setBusy(true);
    try {
      await register(name.trim(), email.trim().toLowerCase(), password);
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'Could not create your account. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthScreen
      title="Create your account"
      subtitle="It only takes a minute."
      footer={
        <Text color={colors.muted}>
          Already registered? <Link href="/login" style={{ color: colors.primary, fontWeight: '600' }}>Sign in</Link>
        </Text>
      }
    >
      <FormError message={formError} />
      <Input
        label="Full name" value={name} onChangeText={setName} error={errors.name}
        autoComplete="name" textContentType="name" returnKeyType="next" onSubmitEditing={() => emailRef.current?.focus()}
      />
      <Input
        ref={emailRef} label="Email" value={email} onChangeText={setEmail} error={errors.email}
        autoCapitalize="none" autoComplete="email" keyboardType="email-address" textContentType="emailAddress"
        returnKeyType="next" onSubmitEditing={() => passwordRef.current?.focus()}
      />
      <Input
        ref={passwordRef} label="Password" value={password} onChangeText={setPassword} error={errors.password}
        secureTextEntry autoComplete="new-password" textContentType="newPassword" returnKeyType="go" onSubmitEditing={submit}
      />
      <Text variant="caption" color={colors.muted}>At least {MIN_PASSWORD} characters.</Text>
      <Button label="Create account" onPress={submit} loading={busy} />
    </AuthScreen>
  );
}
