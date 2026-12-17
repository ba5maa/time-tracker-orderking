import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, RefreshControl, SectionList, StyleSheet, View } from 'react-native';
import { useShifts } from '../../api/queries';
import { Card } from '../../components/Card';
import { Screen } from '../../components/Screen';
import { SkeletonList } from '../../components/Skeleton';
import { EmptyState, ErrorState } from '../../components/StateViews';
import { Pill } from '../../components/StatusBadge';
import { Text } from '../../components/Text';
import { ApiError } from '../../lib/api';
import { formatMinutes, formatTime, localDayKey, relativeDayLabel } from '../../lib/format';
import type { Shift } from '../../lib/types';
import { colors, spacing } from '../../theme';

export default function ShiftsScreen() {
  const q = useShifts(30);

  const sections = useMemo(() => {
    const now = Date.now();
    const upcoming = (q.data ?? []).filter((s) => Date.parse(s.plannedEnd) > now);
    const byDay = new Map<string, { key: string; title: string; data: Shift[] }>();
    for (const s of upcoming) {
      const key = localDayKey(s.plannedStart);
      const g = byDay.get(key) ?? { key, title: relativeDayLabel(s.plannedStart), data: [] };
      g.data.push(s);
      byDay.set(key, g);
    }
    return [...byDay.values()];
  }, [q.data]);

  let body;
  if (q.isPending) {
    body = <View style={styles.pad}><SkeletonList count={4} /></View>;
  } else if (q.isError && !q.data) {
    body = <ErrorState message={q.error instanceof ApiError ? q.error.message : 'Please try again.'} onRetry={() => void q.refetch()} />;
  } else {
    body = (
      <SectionList
        sections={sections}
        keyExtractor={(s) => s.id}
        contentContainerStyle={styles.list}
        stickySectionHeadersEnabled={false}
        refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => void q.refetch()} tintColor={colors.primary} />}
        ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
        renderSectionHeader={({ section }) => <Text variant="heading" style={styles.sectionTitle}>{section.title}</Text>}
        renderItem={({ item }) => <ShiftRow shift={item} />}
        ListEmptyComponent={
          <EmptyState icon="calendar-outline" title="No upcoming shifts" message="When your manager plans a shift for you, it will appear here." />
        }
      />
    );
  }

  return (
    <Screen title="Shifts" subtitle="Your planned shifts for the next 30 days">
      {body}
    </Screen>
  );
}

function ShiftRow({ shift }: { shift: Shift }) {
  const router = useRouter();
  const cancelled = shift.status === 'cancelled';
  const minutes = (Date.parse(shift.plannedEnd) - Date.parse(shift.plannedStart)) / 60_000;
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/shift/[id]', params: { id: shift.id } })}
      accessibilityRole="button"
      accessibilityHint="Opens the shift details"
      accessibilityLabel={`${formatTime(shift.plannedStart)} to ${formatTime(shift.plannedEnd)}, ${shift.location || 'no location'}${cancelled ? ', cancelled' : ''}`}
      style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}
    >
    <Card style={[styles.row, cancelled && { opacity: 0.6 }]}>
      <View style={styles.time}>
        <Text variant="heading" tabular style={cancelled && { textDecorationLine: 'line-through' }}>{formatTime(shift.plannedStart)}</Text>
        <Text variant="caption" color={colors.muted} tabular>to {formatTime(shift.plannedEnd)}</Text>
      </View>
      <View style={{ flex: 1, gap: spacing.xs }}>
        <View style={styles.location}>
          <Ionicons name="location-outline" size={14} color={colors.muted} />
          <Text color={colors.muted} numberOfLines={1} style={{ flex: 1 }}>{shift.location || 'No location set'}</Text>
        </View>
        <Text variant="caption" color={colors.muted}>{formatMinutes(minutes)} shift</Text>
      </View>
      {cancelled ? <Pill tone="danger" label="Cancelled" /> : <Ionicons name="chevron-forward" size={18} color={colors.muted} />}
    </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pad: { padding: spacing.lg },
  list: { padding: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.xxl, flexGrow: 1 },
  sectionTitle: { marginTop: spacing.lg, marginBottom: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  time: { minWidth: 76 },
  location: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
