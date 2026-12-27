import { StyleSheet, Text, type TextProps } from 'react-native';

import {
  Fonts,
  TypeScale,
  type ThemeColor,
  type TypeStyleName,
} from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type ThemedTextProps = TextProps & {
  variant?: TypeStyleName;
  color?: ThemeColor;
  /** Compatibility prop for Expo starter components */
  type?: 'default' | 'title' | 'small' | 'smallBold' | 'subtitle' | 'link' | 'code';
  themeColor?: ThemeColor;
};

const LEGACY_TYPE_MAP: Record<NonNullable<ThemedTextProps['type']>, TypeStyleName> = {
  default: 'body',
  title: 'largeTitle',
  small: 'footnote',
  smallBold: 'footnote',
  subtitle: 'title3',
  link: 'subhead',
  code: 'footnote',
};

export function ThemedText({
  style,
  variant,
  type,
  color,
  themeColor,
  allowFontScaling = true,
  ...rest
}: ThemedTextProps) {
  const theme = useTheme();
  const resolvedVariant: TypeStyleName = variant ?? (type ? LEGACY_TYPE_MAP[type] : 'body');
  const resolvedColor = color ?? themeColor ?? (type === 'link' ? 'tint' : 'text');

  return (
    <Text
      allowFontScaling={allowFontScaling}
      style={[
        {
          color: theme[resolvedColor],
          fontFamily: type === 'code' ? Fonts.mono : Fonts.sans,
        },
        TypeScale[resolvedVariant],
        type === 'smallBold' ? styles.bold : undefined,
        style,
      ]}
      {...rest}
    />
  );
}

const styles = StyleSheet.create({
  bold: {
    fontWeight: '600',
  },
});
