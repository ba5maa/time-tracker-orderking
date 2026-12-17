import { StyleSheet, View } from 'react-native';
import { formatMinutes, formatTime } from '../lib/format';
import type { TimeEntry } from '../lib/types';
import { colors, radius, spacing } from '../theme';
import { Text } from './Text';

const HOUR = 3_600_000;
const MIN = 60_000;

const GREEN = '#22C55E';
const AMBER = '#F59E0B';
const BLUE = '#2563EB';
const RED = '#DC2626';

interface Props {
  /** Local midnight of the day shown. */
  day: Date;
  planned?: { start: string; end: string } | null;
  entry?: TimeEntry | null;
  /** "Now" on the server's clock, for an entry that is still open. */
  now: number;
  /** Minutes of work after which a break is due; drawn as a marker on the planned shift. */
  breakDueAfterMinutes?: number | null;
}

/** One day on a horizontal bar: planned shift (outline), worked time (green), breaks (amber), overtime (blue), late arrival (red). */
export function DayTimeline({ day, planned, entry, now, breakDueAfterMinutes }: Props) {
  const t0 = day.getTime();
  const ps = planned ? Date.parse(planned.start) : null;
  const pe = planned ? Date.parse(planned.end) : null;
  const ci = entry ? Date.parse(entry.clockIn) : null;
  const co = entry ? (entry.clockOut ? Date.parse(entry.clockOut) : now) : null;

  const times = [ps, pe, ci, co, ...(entry?.breaks.map((b) => Date.parse(b.startAt)) ?? [])].filter((t): t is number => t !== null);
  const lo = Math.max(t0, Math.floor(Math.min(t0 + 6 * HOUR, ...times) / HOUR) * HOUR);
  const hi = Math.min(t0 + 32 * HOUR, Math.ceil(Math.max(t0 + 22 * HOUR, ...times) / HOUR) * HOUR);
  const span = hi - lo;
  const pct = (t: number) => Math.min(100, Math.max(0, ((t - lo) / span) * 100));
  const seg = (a: number, b: number) => ({ left: `${pct(a)}%` as const, width: `${Math.max(1, pct(b) - pct(a))}%` as const });

  const step = span > 18 * HOUR ? 4 : 2;
  const ticks: number[] = [];
  for (let t = Math.ceil(lo / HOUR) * HOUR; t <= hi; t += HOUR) if (((t - t0) / HOUR) % step === 0) ticks.push(t);

  const m = entry?.metrics;
  const otStart = entry && co !== null && ci !== null && m ? Math.max(ci, co - m.overtimeMinutes * MIN) : null;
  const dueAt = ps !== null && breakDueAfterMinutes ? ps + breakDueAfterMinutes * MIN : null;

  const summary = [
    planned ? `planned ${formatTime(planned.start)} to ${formatTime(planned.end)}` : null,
    entry ? `worked ${formatTime(entry.clockIn)} to ${entry.clockOut ? formatTime(entry.clockOut) : 'now'}` : null,
  ].filter(Boolean).join(', ') || 'nothing recorded';

  return (
    <View style={{ gap: spacing.sm }}>
      <View style={styles.bar} accessible accessibilityRole="image" accessibilityLabel={`Day timeline: ${summary}`}>
        {ticks.map((t) => <View key={t} style={[styles.tick, { left: `${pct(t)}%` }]} />)}
        {ps !== null && pe !== null && <View style={[styles.planned, seg(ps, pe)]} />}
        {dueAt !== null && pe !== null && dueAt < pe && (
          <View style={[styles.due, { left: `${pct(dueAt)}%` }]} />
        )}
        {ci !== null && co !== null && <View style={[styles.work, seg(ci, co)]} />}
        {otStart !== null && co !== null && m && m.overtimeMinutes > 0 && <View style={[styles.overtime, seg(otStart, co)]} />}
        {entry?.breaks.map((b) => (
          <View key={b.id} style={[styles.brk, seg(Date.parse(b.startAt), b.endAt ? Date.parse(b.endAt) : now)]} />
        ))}
        {ci !== null && m && m.lateMinutes > 0 && <View style={[styles.late, { left: `${pct(ci)}%` }]} />}
        {entry?.isOpen && co !== null && <View style={[styles.live, { left: `${pct(co)}%` }]} />}
      </View>
      <View style={styles.axis} importantForAccessibility="no-hide-descendants">
        {ticks.map((t) => {
          const h = Math.round((t - t0) / HOUR);
          return (
            <Text key={t} variant="caption" color={colors.muted} tabular style={[styles.axisLabel, { left: `${pct(t)}%` }]}>
              {String(h % 24).padStart(2, '0')}
            </Text>
          );
        })}
      </View>
      <View style={styles.legend}>
        {planned && <LegendItem label="Planned" style={styles.legendPlanned} />}
        {dueAt !== null && <LegendItem label={`Break due (${formatMinutes(breakDueAfterMinutes ?? 0)})`} style={{ backgroundColor: AMBER, opacity: 0.55 }} />}
        {entry && <LegendItem label="Worked" style={{ backgroundColor: GREEN }} />}
        {entry && entry.breaks.length > 0 && <LegendItem label="Break" style={{ backgroundColor: AMBER }} />}
        {m && m.overtimeMinutes > 0 && <LegendItem label="Overtime" style={{ backgroundColor: BLUE }} />}
        {m && m.lateMinutes > 0 && <LegendItem label="Late" style={{ backgroundColor: RED }} />}
      </View>
    </View>
  );
}

function LegendItem({ label, style }: { label: string; style: object }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.swatch, style]} />
      <Text variant="caption" color={colors.muted}>{label}</Text>
    </View>
  );
}

const BAR_H = 56;
const styles = StyleSheet.create({
  bar: { height: BAR_H, borderRadius: radius.md, backgroundColor: colors.bg, overflow: 'hidden' },
  tick: { position: 'absolute', top: 0, bottom: 0, width: StyleSheet.hairlineWidth, backgroundColor: colors.border },
  planned: { position: 'absolute', top: 5, bottom: 5, borderRadius: radius.sm, borderWidth: 2, borderColor: colors.navy },
  due: { position: 'absolute', top: 5, bottom: 5, width: 3, backgroundColor: AMBER, opacity: 0.55 },
  work: { position: 'absolute', top: 16, bottom: 16, borderRadius: 4, backgroundColor: GREEN },
  overtime: { position: 'absolute', top: 16, bottom: 16, borderRadius: 4, backgroundColor: BLUE },
  brk: { position: 'absolute', top: 16, bottom: 16, backgroundColor: AMBER },
  late: { position: 'absolute', top: 0, bottom: 0, width: 3, backgroundColor: RED },
  live: { position: 'absolute', top: BAR_H / 2 - 6, width: 12, height: 12, marginLeft: -6, borderRadius: 6, backgroundColor: GREEN, borderWidth: 2, borderColor: '#fff' },
  axis: { height: 14 },
  axisLabel: { position: 'absolute', fontSize: 10, lineHeight: 14, transform: [{ translateX: -6 }] },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.md, rowGap: spacing.xs },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatch: { width: 14, height: 10, borderRadius: 3 },
  legendPlanned: { borderWidth: 2, borderColor: colors.navy, backgroundColor: 'transparent' },
});
