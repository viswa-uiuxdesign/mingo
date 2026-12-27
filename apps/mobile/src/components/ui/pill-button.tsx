import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { Radii, Spacing, TouchTarget } from '@/constants/theme';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { useTheme } from '@/hooks/use-theme';

import { ThemedText } from '../themed-text';

export type PillButtonVariant = 'primary' | 'secondary' | 'outline' | 'destructive' | 'dark';

export interface PillButtonProps extends Omit<PressableProps, 'style' | 'children'> {
  label: string;
  variant?: PillButtonVariant;
  loading?: boolean;
  fullWidth?: boolean;
  pill?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * Primary action button styled after the Airbnb reference UI:
 * - Primary: #E00B41 coral-rose (4.89:1 WCAG AA contrast) with 10px rounded corners
 * - Outline: crisp 1px #222222 / white border matching Airbnb auth & filter controls
 * - Secondary: subtle #F7F7F7 surface fill
 */
export function PillButton({
  label,
  variant = 'primary',
  loading = false,
  disabled = false,
  fullWidth = false,
  pill = false,
  accessibilityLabel,
  style,
  ...rest
}: PillButtonProps) {
  const theme = useTheme();
  const reduceMotion = useReducedMotion();
  const isDisabled = disabled || loading;

  const backgroundColor =
    variant === 'primary'
      ? isDisabled && !loading
        ? theme.surfaceMuted
        : theme.accent
      : variant === 'dark'
        ? theme.floatingPill
        : variant === 'secondary'
          ? theme.surface
          : variant === 'destructive'
            ? theme.dangerSurface
            : theme.background;

  const textColor =
    variant === 'primary'
      ? isDisabled && !loading
        ? 'textSecondary'
        : 'accentText'
      : variant === 'dark'
        ? 'textInverse'
        : variant === 'destructive'
          ? 'danger'
          : 'text';

  const borderColor = variant === 'outline' ? theme.text : 'transparent';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.button,
        { borderRadius: pill ? Radii.pill : Radii.sm + 2 },
        fullWidth && styles.fullWidth,
        {
          backgroundColor,
          borderColor,
          borderWidth: variant === 'outline' ? 1 : 0,
          opacity: loading ? 0.85 : pressed ? 0.86 : 1,
          transform: [{ scale: pressed && !reduceMotion ? 0.985 : 1 }],
        },
        style,
      ]}
      {...rest}>
      {loading ? (
        <ActivityIndicator
          size="small"
          color={
            variant === 'primary'
              ? theme.accentText
              : variant === 'destructive'
                ? theme.danger
                : theme.text
          }
        />
      ) : (
        <ThemedText variant="headline" color={textColor}>
          {label}
        </ThemedText>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: TouchTarget.min + 4,
    paddingHorizontal: Spacing.five,
    paddingVertical: Spacing.three,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: Spacing.two,
  },
  fullWidth: {
    width: '100%',
  },
});
