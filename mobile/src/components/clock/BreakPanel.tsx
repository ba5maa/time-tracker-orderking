import { StyleSheet, View } from 'react-native';
import { Button } from '../Button';
import { Card } from '../Card';
import { Text } from '../Text';
import { formatClock, formatMinutes } from '../../lib/format';
import { colors, spacing } from '../../theme';

interface Props {
  onBreak: boolean;
  runningBreakSeconds: number;
  totalBreakMinutes: number;
  busy: boolean;
  onToggle: () => void;
}

export function BreakPanel({ onBreak, runningBreakSeconds, totalBreakMinutes, busy, onToggle }: Props) {
  return (
    <Card style={styles.card}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="label" color={colors.muted}>{onBreak ? 'BREAK RUNNING' : 'BREAK'}</Text>
        {onBreak ? (
          <Text variant="title" tabular color={colors.warning} accessibilityRole="timer">
            {formatClock(runningBreakSeconds)}
          </Text>
        ) : (
          <Text variant="heading">{totalBreakMinutes > 0 ? `${formatMinutes(totalBreakMinutes)} taken` : 'No break yet'}</Text>
        )}
        {onBreak && <Text variant="caption" color={colors.muted}>{formatMinutes(totalBreakMinutes)} taken today</Text>}
      </View>
      <Button
        label={onBreak ? 'End break' : 'Start break'}
        variant={onBreak ? 'primary' : 'secondary'}
        onPress={onToggle}
        loading={busy}
        style={styles.button}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  button: { minWidth: 124 },
});
