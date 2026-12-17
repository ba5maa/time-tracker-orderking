import type { ReactNode } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, spacing } from '../theme';
import { Text } from './Text';

interface Props {
  title?: string;
  subtitle?: string;
  children: ReactNode;
  /** Wrap children in a pull-to-refresh ScrollView. Omit when the child is its own list. */
  onRefresh?: () => void;
  refreshing?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
  /** Apply the top safe-area inset. Turn off under a native header. */
  inset?: boolean;
}

/** Page chrome: background, safe-area top inset, large title, optional pull-to-refresh. */
export function Screen({ title, subtitle, children, onRefresh, refreshing = false, contentStyle, inset = true }: Props) {
  const insets = useSafeAreaInsets();
  const header = title ? (
    <View style={styles.header}>
      <Text variant="title">{title}</Text>
      {!!subtitle && <Text color={colors.muted}>{subtitle}</Text>}
    </View>
  ) : null;

  return (
    <View style={[styles.root, { paddingTop: inset ? insets.top : 0 }]}>
      {onRefresh ? (
        <ScrollView
          contentContainerStyle={[styles.content, contentStyle]}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
          keyboardShouldPersistTaps="handled"
        >
          {header}
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.flex, contentStyle]}>
          {header && <View style={styles.listHeader}>{header}</View>}
          {children}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxl },
  header: { gap: spacing.xs, paddingTop: spacing.sm },
  listHeader: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.md },
});
