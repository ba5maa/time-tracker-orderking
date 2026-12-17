import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { Card } from '../Card';
import { Text } from '../Text';
import { describeRule, type BreakStatus } from '../../lib/breakRules';
import { formatMinutes } from '../../lib/format';
import type { BreakRule } from '../../lib/types';
import { colors, radius, spacing } from '../../theme';

interface Props {
  rules: readonly BreakRule[];
  /** Present only while clocked in. */
  status: BreakStatus | null;
}

const UPCOMING_WARNING_MINUTES = 60;

export function BreakRulesCard({ rules, status }: Props) {
  if (rules.length === 0) return null;
  const banner = status ? bannerFor(status) : null;

  return (
    <Card style={{ gap: spacing.md }}>
      <Text variant="heading">Break rules</Text>
      {banner && (
        <View style={[styles.banner, { backgroundColor: banner.bg }]} accessibilityRole="alert">
          <Ionicons name={banner.icon} size={20} color={banner.fg} />
          <Text variant="label" color={banner.fg} style={{ flex: 1 }}>{banner.text}</Text>
        </View>
      )}
      <View style={{ gap: spacing.sm }}>
        {[...rules].sort((a, b) => a.minWorkMinutes - b.minWorkMinutes).map((r) => (
          <View key={r.minWorkMinutes} style={styles.rule}>
            <Ionicons name="cafe-outline" size={16} color={colors.muted} />
            <Text color={colors.muted}>{describeRule(r)}</Text>
          </View>
        ))}
      </View>
    </Card>
  );
}

function bannerFor(s: BreakStatus) {
  if (s.missingMinutes > 0) {
    return {
      bg: colors.warningSoft, fg: colors.warning, icon: 'warning-outline' as const,
      text: `Break required: ${formatMinutes(Math.ceil(s.missingMinutes))} still needed. Any missing time is deducted from your paid hours.`,
    };
  }
  if (s.requiredMinutes > 0) {
    return { bg: colors.successSoft, fg: colors.success, icon: 'checkmark-circle-outline' as const, text: 'Break requirement met.' };
  }
  if (s.upcoming && s.upcoming.inMinutes <= UPCOMING_WARNING_MINUTES) {
    return {
      bg: colors.infoSoft, fg: colors.info, icon: 'information-circle-outline' as const,
      text: `A ${s.upcoming.rule.requiredBreakMinutes} min break becomes required in ${formatMinutes(Math.ceil(s.upcoming.inMinutes))}.`,
    };
  }
  return null;
}

const styles = StyleSheet.create({
  banner: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md, borderRadius: radius.md },
  rule: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
