import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo, useState } from 'react';
import { Alert, View } from 'react-native';
import {
  keys, useBreakRules, useClockIn, useClockOut, useCurrentEntry, useEndBreak, useEntryHistory, useMe, useShifts, useStartBreak,
} from '../../api/queries';
import { BreakPanel } from '../../components/clock/BreakPanel';
import { BreakRulesCard } from '../../components/clock/BreakRulesCard';
import { ClockHero } from '../../components/clock/ClockHero';
import { PlannedActualCard } from '../../components/clock/PlannedActualCard';
import { Card } from '../../components/Card';
import { Screen } from '../../components/Screen';
import { Skeleton } from '../../components/Skeleton';
import { ErrorState } from '../../components/StateViews';
import { useNow } from '../../hooks/useNow';
import { ApiError } from '../../lib/api';
import { breakStatus } from '../../lib/breakRules';
import { formatMinutes, localDayKey } from '../../lib/format';
import { spacing } from '../../theme';

const errorMessage = (e: unknown) => (e instanceof ApiError ? e.message : 'Please try again.');

export default function ClockScreen() {
  const qc = useQueryClient();
  const me = useMe();
  const current = useCurrentEntry();
  const shifts = useShifts(1);
  const rules = useBreakRules();
  const history = useEntryHistory();
  const clockIn = useClockIn();
  const clockOut = useClockOut();
  const startBreak = useStartBreak();
  const endBreak = useEndBreak();
  const [refreshing, setRefreshing] = useState(false);

  const open = current.data?.entry ?? null;
  const offset = current.data?.clockOffsetMs ?? 0;
  const deviceNow = useNow(!!open);
  const serverNow = deviceNow + offset; // the server's clock, so the timer matches the recorded times

  const runningBreak = open?.breaks.find((b) => b.endAt === null) ?? null;
  const status = useMemo(
    () => (open && rules.data ? breakStatus(Date.parse(open.clockIn), serverNow, open.breaks, rules.data) : null),
    [open, rules.data, serverNow],
  );

  // Today's finished entry (after clocking out) keeps the Planned vs Actual card useful.
  const todayEntry = useMemo(() => {
    if (open) return open;
    const today = localDayKey(new Date().toISOString());
    return history.data?.pages[0]?.data.find((e) => localDayKey(e.clockIn) === today) ?? null;
  }, [open, history.data]);

  const plannedShift = useMemo(() => {
    if (todayEntry?.shift) return todayEntry.shift;
    const list = (shifts.data ?? []).filter((s) => s.status === 'scheduled');
    return list.find((s) => Date.parse(s.plannedEnd) > Date.now()) ?? list[list.length - 1] ?? null;
  }, [todayEntry, shifts.data]);

  const gross = status?.grossMinutes ?? 0;
  const breakMin = status?.breakMinutes ?? 0;
  const workedSeconds = open ? Math.max(0, (serverNow - Date.parse(open.clockIn)) / 1000 - breakMin * 60) : 0;
  const runningBreakSeconds = runningBreak ? Math.max(0, (serverNow - Date.parse(runningBreak.startAt)) / 1000) : 0;

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.allSettled([
      qc.invalidateQueries({ queryKey: keys.current }),
      qc.invalidateQueries({ queryKey: keys.entries }),
      qc.invalidateQueries({ queryKey: ['shifts'] }),
      qc.invalidateQueries({ queryKey: keys.breakRules }),
    ]);
    setRefreshing(false);
  }, [qc]);

  function doClockIn() {
    clockIn.mutate(undefined, { onError: (e) => Alert.alert('Could not clock in', errorMessage(e)) });
  }

  function doClockOut() {
    const missing = status ? Math.ceil(status.missingMinutes) : 0;
    const message = missing > 0
      ? `You still owe ${formatMinutes(missing)} of break. That time will be deducted from your paid hours.`
      : `You have worked ${formatMinutes(gross - breakMin)} today.`;
    Alert.alert('Clock out?', message, [
      { text: 'Keep working', style: 'cancel' },
      {
        text: 'Clock out',
        style: 'destructive',
        onPress: () => clockOut.mutate(undefined, { onError: (e) => Alert.alert('Could not clock out', errorMessage(e)) }),
      },
    ]);
  }

  function toggleBreak() {
    const onError = (e: unknown) => Alert.alert('Break error', errorMessage(e));
    if (runningBreak) endBreak.mutate(runningBreak.id, { onError });
    else if (open) startBreak.mutate(open.id, { onError });
  }

  const firstName = me.data?.name.split(' ')[0];
  const subtitle = new Date().toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' });
  const title = firstName ? `Hi, ${firstName}` : 'Time clock';

  if (current.isPending) {
    return (
      <Screen title={title} subtitle={subtitle}>
        <ClockSkeleton />
      </Screen>
    );
  }
  if (current.isError && !current.data) {
    return (
      <Screen title={title} subtitle={subtitle}>
        <ErrorState message={errorMessage(current.error)} onRetry={() => void current.refetch()} />
      </Screen>
    );
  }

  return (
    <Screen title={title} subtitle={subtitle} onRefresh={() => void onRefresh()} refreshing={refreshing}>
      <ClockHero
        clockedIn={!!open}
        onBreak={!!runningBreak}
        workedSeconds={workedSeconds}
        clockInIso={open?.clockIn ?? null}
        busy={clockIn.isPending || clockOut.isPending}
        onPress={open ? doClockOut : doClockIn}
      />
      {open && (
        <BreakPanel
          onBreak={!!runningBreak}
          runningBreakSeconds={runningBreakSeconds}
          totalBreakMinutes={breakMin}
          busy={startBreak.isPending || endBreak.isPending}
          onToggle={toggleBreak}
        />
      )}
      <PlannedActualCard
        shift={plannedShift}
        entry={todayEntry}
        liveWorkedMinutes={open ? Math.max(0, gross - breakMin) : null}
      />
      {rules.data && <BreakRulesCard rules={rules.data} status={status} />}
    </Screen>
  );
}

function ClockSkeleton() {
  return (
    <View style={{ gap: spacing.lg }}>
      <View style={{ alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md }}>
        <Skeleton width={120} height={14} />
        <Skeleton width={240} height={48} />
        <Skeleton width={184} height={184} style={{ borderRadius: 92, marginTop: spacing.xl }} />
      </View>
      <Card style={{ gap: spacing.sm }}>
        <Skeleton width="40%" height={14} />
        <Skeleton width="80%" height={18} />
      </Card>
      <Card style={{ gap: spacing.sm }}>
        <Skeleton width="30%" height={14} />
        <Skeleton width="90%" height={14} />
      </Card>
    </View>
  );
}
