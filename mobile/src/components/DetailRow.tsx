import { StyleSheet, View } from 'react-native';
import { colors, spacing } from '../theme';
import { Text } from './Text';

export function DetailRow({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <View style={styles.row} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text color={colors.muted}>{label}</Text>
      <Text variant="heading" tabular color={tone ?? colors.ink}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: spacing.md },
});
