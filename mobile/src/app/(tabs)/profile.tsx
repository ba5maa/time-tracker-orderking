import { Ionicons } from '@expo/vector-icons';
import { Alert, StyleSheet, View } from 'react-native';
import { useMe } from '../../api/queries';
import { useAuth } from '../../auth/AuthContext';
import { Avatar } from '../../components/Avatar';
import { FormError, FormNotice } from '../../components/AuthScreen';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Screen } from '../../components/Screen';
import { Skeleton } from '../../components/Skeleton';
import { ErrorState } from '../../components/StateViews';
import { Pill } from '../../components/StatusBadge';
import { Text } from '../../components/Text';
import { useAvatarPicker } from '../../hooks/useAvatarPicker';
import { ApiError } from '../../lib/api';
import { colors, spacing } from '../../theme';

export default function ProfileScreen() {
  const { signOut } = useAuth();
  const me = useMe();
  const avatar = useAvatarPicker();

  function confirmSignOut() {
    Alert.alert('Sign out?', 'You will need to sign in again.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: () => void signOut() },
    ]);
  }

  if (me.isPending) {
    return (
      <Screen title="Profile">
        <View style={{ alignItems: 'center', gap: spacing.md }}>
          <Skeleton width={88} height={88} style={{ borderRadius: 44 }} />
          <Skeleton width={160} height={20} />
        </View>
        <Card style={{ gap: spacing.md }}><Skeleton height={16} /><Skeleton height={16} /><Skeleton height={16} /></Card>
      </Screen>
    );
  }
  if (me.isError || !me.data) {
    return (
      <Screen title="Profile">
        <ErrorState message={me.error instanceof ApiError ? me.error.message : 'Please try again.'} onRetry={() => void me.refetch()} />
      </Screen>
    );
  }

  const u = me.data;
  return (
    <Screen title="Profile" onRefresh={() => void me.refetch()} refreshing={me.isRefetching}>
      <View style={styles.hero}>
        <Avatar name={u.name} uri={u.avatarUrl} />
        <Button
          label={u.avatarUrl ? 'Change photo' : 'Add photo'}
          variant="ghost"
          onPress={() => void avatar.pick()}
          loading={avatar.uploading}
        />
        <View style={{ alignSelf: 'stretch' }}>
          <FormError message={avatar.error} />
          <FormNotice message={avatar.done ? 'Profile photo updated.' : null} />
        </View>
        <Text variant="title">{u.name}</Text>
        <Pill tone="neutral" label={u.role.charAt(0).toUpperCase() + u.role.slice(1)} />
      </View>

      <Card style={{ gap: spacing.lg }}>
        <InfoRow icon="mail-outline" label="Email" value={u.email} />
        <InfoRow icon="flag-outline" label="Weekly target" value={`${u.weeklyTargetHours} hours`} />
      </Card>

      <Button label="Sign out" variant="danger" onPress={confirmSignOut} />
    </Screen>
  );
}

function InfoRow({ icon, label, value }: { icon: keyof typeof Ionicons.glyphMap; label: string; value: string }) {
  return (
    <View style={styles.info}>
      <Ionicons name={icon} size={20} color={colors.muted} />
      <View style={{ flex: 1 }}>
        <Text variant="caption" color={colors.muted}>{label}</Text>
        <Text variant="heading">{value}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.md },
  info: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
});
