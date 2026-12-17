import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, spacing } from '../theme';
import { Text } from './Text';

interface Props {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}

/** Shared layout for login, register and forgot-password. */
export function AuthScreen({ title, subtitle, children, footer }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: insets.top + spacing.xxl, paddingBottom: insets.bottom + spacing.xl }]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.logo}>
          <Ionicons name="time" size={30} color="#fff" />
        </View>
        <View style={{ gap: spacing.xs }}>
          <Text variant="title">{title}</Text>
          <Text color={colors.muted}>{subtitle}</Text>
        </View>
        <View style={{ gap: spacing.lg }}>{children}</View>
        {footer && <View style={styles.footer}>{footer}</View>}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <View style={styles.error} accessibilityRole="alert">
      <Ionicons name="alert-circle-outline" size={18} color={colors.danger} />
      <Text variant="label" color={colors.danger} style={{ flex: 1 }}>{message}</Text>
    </View>
  );
}

export function FormNotice({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <View style={[styles.error, { backgroundColor: colors.infoSoft }]} accessibilityRole="alert">
      <Ionicons name="information-circle-outline" size={18} color={colors.info} />
      <Text variant="label" color={colors.info} style={{ flex: 1 }}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { paddingHorizontal: spacing.xl, gap: spacing.xl, flexGrow: 1 },
  logo: { width: 60, height: 60, borderRadius: radius.lg, backgroundColor: colors.navy, alignItems: 'center', justifyContent: 'center' },
  footer: { alignItems: 'center', marginTop: 'auto', gap: spacing.sm },
  error: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center', padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.dangerSoft },
});
