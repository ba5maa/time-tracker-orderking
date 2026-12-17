import { StyleSheet, View } from 'react-native';
import { colors, radius, spacing } from '../theme';
import type { EntryStatus } from '../lib/types';
import { Text } from './Text';

const tones = {
  pending: { bg: colors.warningSoft, fg: colors.warning, label: 'Pending' },
  approved: { bg: colors.successSoft, fg: colors.success, label: 'Approved' },
  corrected: { bg: colors.infoSoft, fg: colors.info, label: 'Corrected' },
} as const;

export function StatusBadge({ status }: { status: EntryStatus }) {
  const t = tones[status];
  return (
    <View style={[styles.badge, { backgroundColor: t.bg }]} accessibilityLabel={`Status: ${t.label}`}>
      <Text variant="caption" color={t.fg} style={{ fontWeight: '600' }}>{t.label}</Text>
    </View>
  );
}

export function Pill({ label, tone }: { label: string; tone: 'warning' | 'danger' | 'info' | 'success' | 'neutral' }) {
  const map = {
    warning: [colors.warningSoft, colors.warning],
    danger: [colors.dangerSoft, colors.danger],
    info: [colors.infoSoft, colors.info],
    success: [colors.successSoft, colors.success],
    neutral: [colors.skeleton, colors.muted],
  } as const;
  const [bg, fg] = map[tone];
  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Text variant="caption" color={fg} style={{ fontWeight: '600' }}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { paddingHorizontal: spacing.sm + 2, paddingVertical: 3, borderRadius: radius.pill, alignSelf: 'flex-start' },
});
