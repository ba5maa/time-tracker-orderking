import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { colors, radius, spacing } from '../theme';
import { Button } from './Button';
import { Text } from './Text';

type IconName = keyof typeof Ionicons.glyphMap;

interface EmptyProps {
  icon: IconName;
  title: string;
  message: string;
}

export function EmptyState({ icon, title, message }: EmptyProps) {
  return (
    <View style={styles.wrap}>
      <View style={[styles.icon, { backgroundColor: colors.infoSoft }]}>
        <Ionicons name={icon} size={28} color={colors.info} />
      </View>
      <Text variant="heading">{title}</Text>
      <Text color={colors.muted} style={styles.center}>{message}</Text>
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <View style={styles.wrap} accessibilityRole="alert">
      <View style={[styles.icon, { backgroundColor: colors.dangerSoft }]}>
        <Ionicons name="cloud-offline-outline" size={28} color={colors.danger} />
      </View>
      <Text variant="heading">Something went wrong</Text>
      <Text color={colors.muted} style={styles.center}>{message}</Text>
      <Button label="Try again" variant="secondary" onPress={onRetry} style={{ alignSelf: 'stretch' }} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xxl, paddingHorizontal: spacing.xl },
  icon: { width: 64, height: 64, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  center: { textAlign: 'center' },
});
