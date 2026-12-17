import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { Card } from '../Card';
import { Pill } from '../StatusBadge';
import { Text } from '../Text';
import { formatMinutes, formatTime } from '../../lib/format';
import type { TimeEntry } from '../../lib/types';
import { colors, spacing } from '../../theme';

interface PlannedShift {
  plannedStart: string;
  plannedEnd: string;
  location: string;
}

interface Props {
  shift: PlannedShift | null;
  entry: TimeEntry | null;
  /** Live worked minutes for an open entry. */
  liveWorkedMinutes: number | null;
}

export function PlannedActualCard({ shift, entry, liveWorkedMinutes }: Props) {
  const plannedMinutes = shift ? (Date.parse(shift.plannedEnd) - Date.parse(shift.plannedStart)) / 60_000 : 0;
  const worked = liveWorkedMinutes ?? entry?.metrics.paidMinutes ?? null;

  return (
    <Card style={styles.card}>
      <View style={styles.col}>
        <Text variant="label" color={colors.muted}>PLANNED</Text>
        {shift ? (
          <>
            <Text variant="heading" tabular>{formatTime(shift.plannedStart)} – {formatTime(shift.plannedEnd)}</Text>
            <Text color={colors.muted}>{formatMinutes(plannedMinutes)} shift</Text>
            {!!shift.location && (
              <View style={styles.location}>
                <Ionicons name="location-outline" size={14} color={colors.muted} />
                <Text variant="caption" color={colors.muted} numberOfLines={1} style={{ flex: 1 }}>{shift.location}</Text>
              </View>
            )}
          </>
        ) : (
          <Text color={colors.muted}>No shift planned today</Text>
        )}
      </View>

      <View style={styles.divider} />

      <View style={styles.col}>
        <Text variant="label" color={colors.muted}>ACTUAL</Text>
        {entry ? (
          <>
            <Text variant="heading" tabular>
              {formatTime(entry.clockIn)} – {entry.clockOut ? formatTime(entry.clockOut) : 'now'}
            </Text>
            <Text color={colors.muted}>{worked === null ? '—' : `${formatMinutes(worked)} worked`}</Text>
            <View style={styles.pills}>
              {entry.metrics.lateMinutes > 0 && <Pill tone="warning" label={`Late ${formatMinutes(entry.metrics.lateMinutes)}`} />}
              {!entry.isOpen && entry.metrics.overtimeMinutes > 0 && (
                <Pill tone="info" label={`+${formatMinutes(entry.metrics.overtimeMinutes)} overtime`} />
              )}
            </View>
          </>
        ) : (
          <Text color={colors.muted}>Nothing recorded yet</Text>
        )}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', gap: spacing.lg },
  col: { flex: 1, gap: spacing.xs },
  divider: { width: StyleSheet.hairlineWidth, backgroundColor: colors.border },
  location: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.xs },
});
