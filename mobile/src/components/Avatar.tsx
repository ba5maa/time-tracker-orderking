import { Image, StyleSheet, View } from 'react-native';
import { initials } from '../lib/format';
import { colors, radius } from '../theme';
import { Text } from './Text';

export function Avatar({ name, uri, size = 88 }: { name: string; uri?: string | null; size?: number }) {
  const box = { width: size, height: size, borderRadius: radius.pill };
  if (uri) return <Image source={{ uri }} style={box} accessibilityLabel={`${name}'s photo`} />;
  return (
    <View style={[styles.fallback, box]} accessibilityLabel={`${name}, no photo`}>
      <Text variant="title" color="#fff" style={{ fontSize: size * 0.34 }}>{initials(name)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  fallback: { backgroundColor: colors.navy, alignItems: 'center', justifyContent: 'center' },
});
