import { Ionicons } from '@expo/vector-icons';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../Text';
import { formatClock, formatTime } from '../../lib/format';
import { colors, radius, shadow, spacing } from '../../theme';

interface Props {
  clockedIn: boolean;
  onBreak: boolean;
  workedSeconds: number;
  clockInIso: string | null;
  busy: boolean;
  onPress: () => void;
}

/** Large live timer with the clock-in / clock-out button. */
export function ClockHero({ clockedIn, onBreak, workedSeconds, clockInIso, busy, onPress }: Props) {
  const tint = clockedIn ? colors.primary : colors.success;
  const caption = !clockedIn
    ? 'Ready when you are'
    : onBreak
      ? 'On break · work timer paused'
      : clockInIso
        ? `Working since ${formatTime(clockInIso)}`
        : 'Working';

  return (
    <View style={styles.wrap}>
      <Text variant="label" color={colors.muted}>{clockedIn ? 'TIME WORKED' : 'NOT CLOCKED IN'}</Text>
      <Text
        variant="display"
        tabular
        accessibilityRole="timer"
        accessibilityLabel={`Time worked ${formatClock(workedSeconds)}`}
        style={{ color: clockedIn ? colors.ink : colors.muted }}
      >
        {formatClock(workedSeconds)}
      </Text>
      <Text color={onBreak ? colors.warning : colors.muted}>{caption}</Text>

      <Pressable
        onPress={onPress}
        disabled={busy}
        accessibilityRole="button"
        accessibilityLabel={clockedIn ? 'Clock out' : 'Clock in'}
        accessibilityState={{ busy, disabled: busy }}
        style={({ pressed }) => [
          styles.button,
          { backgroundColor: tint, opacity: busy ? 0.7 : pressed ? 0.9 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] },
        ]}
      >
        {busy ? (
          <ActivityIndicator color="#fff" size="large" />
        ) : (
          <>
            <Ionicons name={clockedIn ? 'stop-circle-outline' : 'play-circle-outline'} size={44} color="#fff" />
            <Text variant="heading" color="#fff" style={styles.buttonLabel}>
              {clockedIn ? 'Clock out' : 'Clock in'}
            </Text>
          </>
        )}
      </Pressable>
    </View>
  );
}

const SIZE = 184;
const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: spacing.xs, paddingVertical: spacing.md },
  button: {
    marginTop: spacing.xl,
    width: SIZE,
    height: SIZE,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    ...shadow,
    shadowOpacity: 0.18,
  },
  buttonLabel: { fontSize: 19 },
});
