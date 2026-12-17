import { Text as RNText, type TextProps, type TextStyle } from 'react-native';
import { colors, fonts } from '../theme';

type Variant = 'display' | 'title' | 'heading' | 'body' | 'label' | 'caption';

const variants: Record<Variant, TextStyle> = {
  display: { fontFamily: fonts.bold, fontSize: 44, lineHeight: 52, letterSpacing: -1 },
  title: { fontFamily: fonts.bold, fontSize: 26, lineHeight: 32, letterSpacing: -0.4 },
  heading: { fontFamily: fonts.semibold, fontSize: 17, lineHeight: 24 },
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22 },
  label: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18 },
  caption: { fontFamily: fonts.regular, fontSize: 12, lineHeight: 16 },
};

interface Props extends TextProps {
  variant?: Variant;
  color?: string;
  tabular?: boolean;
}

export function Text({ variant = 'body', color = colors.ink, tabular, style, ...rest }: Props) {
  return (
    <RNText
      {...rest}
      style={[variants[variant], { color }, tabular && { fontVariant: ['tabular-nums'] }, style]}
    />
  );
}
