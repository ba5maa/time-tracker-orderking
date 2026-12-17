import { Redirect, Stack, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useHistoryEntry } from '../../api/queries';
import { useAuth } from '../../auth/AuthContext';
import { Card } from '../../components/Card';
import { DayTimeline } from '../../components/DayTimeline';
import { DetailRow } from '../../components/DetailRow';
import { Screen } from '../../components/Screen';
import { Skeleton } from '../../components/Skeleton';
import { EmptyState, ErrorState } from '../../components/StateViews';
import { Pill, StatusBadge } from '../../components/StatusBadge';
import { Text } from '../../components/Text';
import { ApiError } from '../../lib/api';
import { formatDate, formatMinutes, formatTime, startOfLocalDay } from '../../lib/format';
import { colors, spacing } from '../../theme';

export default function EntryDetailScreen() {
  const { status } = useAuth();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { query, entry } = useHistoryEntry(String(id));
  if (status === 'signedOut') return <Redirect href="/login" />;

  let body;
  if (query.isPending) {
    body = <Card style={{ gap: spacing.md }}><Skeleton height={56} /><Skeleton height={16} /><Skeleton height={16} /></Card>;
  } else if (query.isError && !entry) {
    body = <ErrorState message={query.error instanceof ApiError ? query.error.message : 'Please try again.'} onRetry={() => void query.refetch()} />;
  } else if (!entry) {
    body = <EmptyState icon="time-outline" title="Entry not found" message="It may have been removed. Go back to History and pick another one." />;
  } else {
    const m = entry.metrics;
    const day = startOfLocalDay(new Date(entry.clockIn));
    body = (
      <>
        <View style={styles.head}>
          <Text variant="label" color={colors.muted}>{formatDate(entry.clockIn)}</Text>
          <Text variant="title" tabular>{formatTime(entry.clockIn)} – {entry.clockOut ? formatTime(entry.clockOut) : 'In progress'}</Text>
          <View style={styles.pills}>
            <StatusBadge status={entry.status} />
            {m.overtimeMinutes > 0 && <Pill tone="info" label={`+${formatMinutes(m.overtimeMinutes)} OT`} />}
            {m.lateMinutes > 0 && <Pill tone="warning" label={`Late ${formatMinutes(m.lateMinutes)}`} />}
            {m.breakShortfallMinutes > 0 && !entry.isOpen && <Pill tone="danger" label="Short break" />}
          </View>
        </View>

        <Card style={{ gap: spacing.md }}>
          <Text variant="heading">Your day</Text>
          <DayTimeline day={day} planned={entry.shift ? { start: entry.shift.plannedStart, end: entry.shift.plannedEnd } : null} entry={entry} now={Date.now()} />
        </Card>

        <Card style={{ gap: spacing.md }}>
          <DetailRow label="Clock in" value={formatTime(entry.clockIn)} />
          <DetailRow label="Clock out" value={entry.clockOut ? formatTime(entry.clockOut) : 'Still clocked in'} />
          <DetailRow label="Breaks" value={formatMinutes(m.breakMinutes)} />
          <DetailRow label="Paid time" value={formatMinutes(m.paidMinutes)} />
          <DetailRow label="Overtime" value={m.overtimeMinutes > 0 ? formatMinutes(m.overtimeMinutes) : 'None'} tone={m.overtimeMinutes > 0 ? colors.info : undefined} />
          {m.lateMinutes > 0 && <DetailRow label="Arrived late by" value={formatMinutes(m.lateMinutes)} tone={colors.warning} />}
          {entry.shift?.location ? <DetailRow label="Location" value={entry.shift.location} /> : null}
        </Card>

        <Card style={{ gap: spacing.sm }}>
          <Text variant="heading">Break times</Text>
          {entry.breaks.length === 0 ? (
            <Text color={colors.muted}>
              No breaks taken.{m.breakShortfallMinutes > 0 && !entry.isOpen ? ` ${formatMinutes(m.breakShortfallMinutes)} was deducted from your paid time.` : ''}
            </Text>
          ) : (
            entry.breaks.map((b) => (
              <DetailRow
                key={b.id}
                label={`${formatTime(b.startAt)} – ${b.endAt ? formatTime(b.endAt) : 'now'}`}
                value={formatMinutes(((b.endAt ? Date.parse(b.endAt) : Date.now()) - Date.parse(b.startAt)) / 60_000)}
              />
            ))
          )}
          {m.breakShortfallMinutes > 0 && !entry.isOpen && entry.breaks.length > 0 && (
            <Text variant="caption" color={colors.danger}>Short by {formatMinutes(m.breakShortfallMinutes)}: deducted from paid time.</Text>
          )}
        </Card>

        {entry.status === 'corrected' && (
          <Card style={[styles.note, { backgroundColor: colors.infoSoft }]}>
            <Text variant="heading" color={colors.info}>Corrected by your manager</Text>
            <Text color={colors.ink}>{entry.correctionNote || 'No note was left.'}</Text>
          </Card>
        )}
      </>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: 'Time entry' }} />
      <Screen inset={false} onRefresh={() => void query.refetch()} refreshing={query.isRefetching}>
        {body}
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  head: { gap: spacing.xs },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.xs },
  note: { gap: spacing.xs },
});
