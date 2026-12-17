import { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';
import { colors, radius, spacing } from '../theme';
import { Card } from './Card';

interface Props {
  width?: DimensionValue;
  height?: number;
  style?: StyleProp<ViewStyle>;
}

/** Pulsing placeholder block shown while data loads. */
export function Skeleton({ width = '100%', height = 16, style }: Props) {
  const opacity = useRef(new Animated.Value(0.5)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.5, duration: 700, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);
  return <Animated.View accessibilityElementsHidden style={[{ width, height, opacity }, styles.block, style]} />;
}

/** Skeleton shaped like a list row card. */
export function SkeletonRow() {
  return (
    <Card style={styles.row}>
      <View style={{ flex: 1, gap: spacing.sm }}>
        <Skeleton width="45%" height={16} />
        <Skeleton width="70%" height={12} />
      </View>
      <Skeleton width={64} height={24} />
    </Card>
  );
}

export function SkeletonList({ count = 4 }: { count?: number }) {
  return (
    <View style={{ gap: spacing.md }}>
      {Array.from({ length: count }, (_, i) => <SkeletonRow key={i} />)}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { backgroundColor: colors.skeleton, borderRadius: radius.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
});
