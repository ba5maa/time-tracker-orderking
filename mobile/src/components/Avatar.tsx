import { useEffect, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { initials } from '../lib/format';
import { colors, radius } from '../theme';
import { Text } from './Text';

/** Round photo. Falls back to initials when there is no photo or the image fails to load (expired link, deleted file). */
export function Avatar({ name, uri, size = 88 }: { name: string; uri?: string | null; size?: number }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [uri]);
  const box = { width: size, height: size, borderRadius: radius.pill };
  if (uri && !failed) {
    return <Image source={{ uri }} style={box} onError={() => setFailed(true)} accessibilityLabel={`${name}'s photo`} />;
  }
  return (
    <View style={[styles.fallback, box]} accessibilityLabel={`${name}, no photo`}>
      <Text variant="title" color="#fff" style={{ fontSize: size * 0.34 }}>{initials(name)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  fallback: { backgroundColor: colors.navy, alignItems: 'center', justifyContent: 'center' },
});
