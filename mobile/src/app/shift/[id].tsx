import { Ionicons } from '@expo/vector-icons';
import { Redirect, Stack, useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useBreakRules, useEntryHistory, useShifts } from '../../api/queries';
import { useAuth } from '../../auth/AuthContext';
import { Card } from '../../components/Card';
import { DayTimeline } from '../../components/DayTimeline';
import { DetailRow } from '../../components/DetailRow';
import { Screen } from '../../components/Screen';
import { Skeleton } from '../../components/Skeleton';
import { EmptyState, ErrorState } from '../../components/StateViews';
import { Pill } from '../../components/StatusBadge';
import { Text } from '../../components/Text';
import { ApiError } from '../../lib/api';
import { formatDate, formatMinutes, formatTime, localDayKey, startOfLocalDay } from '../../lib/format';
import { colors, spacing } from '../../theme';

const diffMinutes = (a: string, b: string) => Math.round((Date.parse(a) - Date.parse(b)) / 60_000);

export default function ShiftDetailScreen() {
  const { status } = useAuth();
  const { id } = useLocalSearchParams<{ id: string }>();
  const shifts = useShifts(30);
  const rules = useBreakRules();
  const historyQ = useEntryHistory();
  const allEntries = historyQ.data?.pages.flatMap((p) => p.data) ?? [];
  if (status === 'signedOut') return <Redirect href="/login" />;

  const shift = shifts.data?.find((s) => s.id === id) ?? null;
  let body;
  if (shifts.isPending) {
    body = <Card style={{ gap: spacing.md }}><Skeleton height={56} /><Skeleton height={16} /><Skeleton height={16} /></Card>;
  } else if (shifts.isError && !shift) {
    body = <ErrorState message={shifts.error instanceof ApiError ? shifts.error.message : 'Please try again.'} onRetry={() => void shifts.refetch()} />;
  } else if (!shift) {
    body = <EmptyState icon="calendar-outline" title="Shift not found" message="It may have been changed or cancelled. Go back to Shifts and pick another one." />;
  } else {
    const cancelled = shift.status === 'cancelled';
    const plannedMin = diffMinutes(shift.plannedEnd, shift.plannedStart);
    const day = startOfLocalDay(new Date(shift.plannedStart));
    // The entry for this shift: linked by id, else any entry that started the same day.
    const entry = allEntries.find((e) => e.shiftId === shift.id) ?? allEntries.find((e) => localDayKey(e.clockIn) === localDayKey(shift.plannedStart)) ?? null;
    const firstRule = [...(rules.data ?? [])].sort((a, b) => a.minWorkMinutes - b.minWorkMinutes)[0] ?? null;
    const dueAfter = firstRule?.minWorkMinutes ?? 360;
    const dueLength = firstRule?.requiredBreakMinutes ?? 30;
    const m = entry?.metrics;

    body = (
      <>
        <View style={styles.head}>
          <Text variant="label" color={colors.muted}>{formatDate(shift.plannedStart)}</Text>
          <Text variant="title" tabular style={cancelled && { textDecorationLine: 'line-through' }}>
            {formatTime(shift.plannedStart)} – {formatTime(shift.plannedEnd)}
          </Text>
          <View style={styles.location}>
            <Ionicons name="location-outline" size={16} color={colors.muted} />
            <Text color={colors.muted} style={{ flex: 1 }}>{shift.location || 'No location set'}</Text>
          </View>
          {cancelled && <Pill tone="danger" label="Cancelled" />}
        </View>

        <Card style={{ gap: spacing.md }}>
          <Text variant="heading">Planned day</Text>
          <DayTimeline day={day} planned={{ start: shift.plannedStart, end: shift.plannedEnd }} entry={null} now={Date.now()} breakDueAfterMinutes={plannedMin > dueAfter ? dueAfter : null} />
          <DetailRow label="Starts" value={formatTime(shift.plannedStart)} />
          <DetailRow label="Ends" value={formatTime(shift.plannedEnd)} />
          <DetailRow label="Length" value={formatMinutes(plannedMin)} />
          <DetailRow label="Break" value={plannedMin > dueAfter ? `${formatMinutes(dueLength)} due after ${formatMinutes(dueAfter)} of work` : 'None due on this shift'} />
          <DetailRow label="Location" value={shift.location || 'Not set'} />
        </Card>

        {!cancelled && (
          <Card style={{ gap: spacing.md }}>
            <Text variant="heading">Planned vs actual</Text>
            {historyQ.isPending ? (
              <Skeleton height={56} />
            ) : !entry || !m ? (
              <Text color={colors.muted}>
                {Date.parse(shift.plannedStart) > Date.now() ? 'This shift has not started yet.' : 'You have not clocked in for this shift.'}
              </Text>
            ) : (
              <>
                <DayTimeline day={day} planned={{ start: shift.plannedStart, end: shift.plannedEnd }} entry={entry} now={Date.now()} />
                <DetailRow
                  label="Clock in"
                  value={`${formatTime(entry.clockIn)} (planned ${formatTime(shift.plannedStart)})`}
                />
                <DetailRow
                  label="Arrival"
                  value={m.lateMinutes > 0 ? `${formatMinutes(m.lateMinutes)} late` : 'On time'}
                  tone={m.lateMinutes > 0 ? colors.warning : colors.success}
                />
                <DetailRow label="Clock out" value={entry.clockOut ? `${formatTime(entry.clockOut)} (planned ${formatTime(shift.plannedEnd)})` : 'Still clocked in'} />
                <DetailRow label="Paid vs planned" value={`${formatMinutes(m.paidMinutes)} of ${formatMinutes(plannedMin)}`} />
                {m.overtimeMinutes > 0 && <DetailRow label="Overtime" value={formatMinutes(m.overtimeMinutes)} tone={colors.info} />}
              </>
            )}
          </Card>
        )}
      </>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: 'Shift' }} />
      <Screen inset={false} onRefresh={() => { void shifts.refetch(); void historyQ.refetch(); }} refreshing={shifts.isRefetching}>
        {body}
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  head: { gap: spacing.xs },
  location: { flexDirection: 'row', alignItems: 'center', gap: 4 },
});
