import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, SectionList, StyleSheet, View } from 'react-native';
import { useEntryHistory } from '../../api/queries';
import { EntryRow } from '../../components/EntryRow';
import { Screen } from '../../components/Screen';
import { SkeletonList } from '../../components/Skeleton';
import { EmptyState, ErrorState } from '../../components/StateViews';
import { Text } from '../../components/Text';
import { ApiError } from '../../lib/api';
import { formatHours } from '../../lib/format';
import { groupByDay, groupByWeek } from '../../lib/group';
import { colors, radius, spacing } from '../../theme';

type Mode = 'day' | 'week';

export default function HistoryScreen() {
  const [mode, setMode] = useState<Mode>('day');
  const q = useEntryHistory();

  const entries = useMemo(() => q.data?.pages.flatMap((p) => p.data) ?? [], [q.data]);
  const sections = useMemo(() => (mode === 'day' ? groupByDay(entries) : groupByWeek(entries)), [entries, mode]);

  let body;
  if (q.isPending) {
    body = <View style={styles.pad}><SkeletonList count={5} /></View>;
  } else if (q.isError && entries.length === 0) {
    body = <ErrorState message={q.error instanceof ApiError ? q.error.message : 'Please try again.'} onRetry={() => void q.refetch()} />;
  } else {
    body = (
      <SectionList
        sections={sections}
        keyExtractor={(e) => e.id}
        contentContainerStyle={styles.list}
        stickySectionHeadersEnabled={false}
        refreshControl={<RefreshControl refreshing={q.isRefetching && !q.isFetchingNextPage} onRefresh={() => void q.refetch()} tintColor={colors.primary} />}
        onEndReached={() => { if (q.hasNextPage && !q.isFetchingNextPage) void q.fetchNextPage(); }}
        onEndReachedThreshold={0.4}
        ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
        renderSectionHeader={({ section }) => (
          <View style={styles.sectionHeader}>
            <Text variant="heading">{mode === 'week' ? `Week of ${section.title}` : section.title}</Text>
            <Text variant="label" color={colors.muted} tabular>
              {formatHours(section.paidMinutes)}
              {section.overtimeMinutes > 0 ? ` · +${formatHours(section.overtimeMinutes)} OT` : ''}
            </Text>
          </View>
        )}
        renderItem={({ item }) => <EntryRow entry={item} showDate={mode === 'week'} />}
        ListEmptyComponent={
          <EmptyState icon="time-outline" title="No time entries yet" message="Your clocked hours will show up here after your first shift." />
        }
        ListFooterComponent={q.isFetchingNextPage ? <ActivityIndicator style={{ padding: spacing.lg }} color={colors.primary} /> : undefined}
      />
    );
  }

  return (
    <Screen title="History" subtitle="Your hours, overtime and approval status">
      <View style={styles.segment} accessibilityRole="tablist">
        {(['day', 'week'] as const).map((m) => (
          <Pressable
            key={m}
            onPress={() => setMode(m)}
            accessibilityRole="tab"
            accessibilityState={{ selected: mode === m }}
            style={[styles.segmentItem, mode === m && styles.segmentActive]}
          >
            <Text variant="label" color={mode === m ? colors.ink : colors.muted}>{m === 'day' ? 'By day' : 'By week'}</Text>
          </Pressable>
        ))}
      </View>
      {body}
    </Screen>
  );
}

const styles = StyleSheet.create({
  pad: { padding: spacing.lg },
  list: { padding: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.xxl, flexGrow: 1 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: spacing.lg, marginBottom: spacing.sm },
  segment: { flexDirection: 'row', marginHorizontal: spacing.lg, padding: 3, borderRadius: radius.md, backgroundColor: colors.skeleton },
  segmentItem: { flex: 1, paddingVertical: spacing.sm, alignItems: 'center', borderRadius: radius.sm },
  segmentActive: { backgroundColor: colors.surface },
});
