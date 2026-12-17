import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useUpdateName } from '../../api/queries';
import { ApiError } from '../../lib/api';
import { colors, spacing } from '../../theme';
import { FormError, FormNotice } from '../AuthScreen';
import { Button } from '../Button';
import { Card } from '../Card';
import { Input } from '../Input';
import { Text } from '../Text';

export function EditNameCard({ name }: { name: string }) {
  const update = useUpdateName();
  const [value, setValue] = useState(name);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const trimmed = value.trim();
  const unchanged = trimmed === name;

  function save() {
    setSaved(false);
    if (!trimmed) return setError('Enter your name.');
    if (trimmed.length > 100) return setError('That name is too long (100 characters max).');
    setError(null);
    update.mutate(trimmed, {
      onSuccess: () => setSaved(true),
      onError: (e) => setError(e instanceof ApiError ? e.message : 'Could not save your name. Please try again.'),
    });
  }

  return (
    <Card style={styles.card}>
      <Text variant="heading">Your name</Text>
      <Input
        label="Display name"
        value={value}
        onChangeText={(t) => { setValue(t); setSaved(false); }}
        autoCapitalize="words"
        autoComplete="name"
        textContentType="name"
        maxLength={100}
        returnKeyType="done"
        onSubmitEditing={save}
      />
      <FormError message={error} />
      <FormNotice message={saved ? 'Name updated.' : null} />
      <View>
        <Button label="Save name" onPress={save} loading={update.isPending} disabled={unchanged} />
      </View>
      <Text variant="caption" color={colors.muted}>Your role and weekly target are set by your manager.</Text>
    </Card>
  );
}

const styles = StyleSheet.create({ card: { gap: spacing.md } });
