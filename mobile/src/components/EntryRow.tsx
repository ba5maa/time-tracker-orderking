import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { formatDate, formatMinutes, formatTime } from '../lib/format';
import type { TimeEntry } from '../lib/types';
import { colors, spacing } from '../theme';
import { Card } from './Card';
import { Pill, StatusBadge } from './StatusBadge';
import { Text } from './Text';

export function EntryRow({ entry, showDate }: { entry: TimeEntry; showDate?: boolean }) {
  const router = useRouter();
  const m = entry.metrics;
  const hours = formatMinutes(m.paidMinutes);
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/entry/[id]', params: { id: entry.id } })}
      accessibilityRole="button"
      accessibilityHint="Opens the entry details"
      style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}
      accessibilityLabel={`${formatDate(entry.clockIn)}, ${formatTime(entry.clockIn)} to ${entry.clockOut ? formatTime(entry.clockOut) : 'now'}, ${hours}, ${entry.status}`}
    >
    <Card style={styles.card}>
      <View style={{ flex: 1, gap: spacing.xs }}>
        {showDate && <Text variant="label" color={colors.muted}>{formatDate(entry.clockIn)}</Text>}
        <Text variant="heading" tabular>
          {formatTime(entry.clockIn)} – {entry.clockOut ? formatTime(entry.clockOut) : 'In progress'}
        </Text>
        <View style={styles.pills}>
          <StatusBadge status={entry.status} />
          {m.overtimeMinutes > 0 && <Pill tone="info" label={`+${formatMinutes(m.overtimeMinutes)} OT`} />}
          {m.lateMinutes > 0 && <Pill tone="warning" label={`Late ${formatMinutes(m.lateMinutes)}`} />}
          {m.breakShortfallMinutes > 0 && !entry.isOpen && <Pill tone="danger" label="Short break" />}
        </View>
        {entry.status === 'corrected' && !!entry.correctionNote && (
          <Text variant="caption" color={colors.muted} numberOfLines={2}>Note: {entry.correctionNote}</Text>
        )}
      </View>
      <View style={styles.hours}>
        <Text variant="title" tabular>{hours}</Text>
        <Text variant="caption" color={colors.muted}>paid</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.muted} />
    </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  hours: { alignItems: 'flex-end' },
});
