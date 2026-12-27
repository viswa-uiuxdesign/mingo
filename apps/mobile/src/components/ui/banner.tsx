import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { ThemedText } from '../themed-text';
import { AppIcon, type AppIconName } from './app-icon';
import { SurfaceCard } from './surface-card';

export type BannerTone = 'error' | 'success' | 'warning' | 'info';

export interface BannerProps {
  tone?: BannerTone;
  message: string;
  icon?: AppIconName;
  style?: StyleProp<ViewStyle>;
}

/**
 * Accessible inline status / feedback banner.
 * Always pairs an icon + text (never relies on color alone).
 */
export function Banner({ tone = 'info', message, icon, style }: BannerProps) {
  const theme = useTheme();

  const resolvedIcon: AppIconName =
    icon ??
    (tone === 'error'
      ? 'exclamationmark.circle.fill'
      : tone === 'success'
        ? 'checkmark.circle.fill'
        : tone === 'warning'
          ? 'hourglass'
          : 'info');

  const tintColor =
    tone === 'error'
      ? theme.danger
      : tone === 'success'
        ? theme.success
        : tone === 'warning'
          ? theme.warning
          : theme.accent;

  const textColor =
    tone === 'error'
      ? 'danger'
      : tone === 'success'
        ? 'success'
        : tone === 'warning'
          ? 'warning'
          : tone === 'info'
            ? 'textSecondary'
            : 'text';

  return (
    <SurfaceCard
      accessibilityRole={tone === 'error' ? 'alert' : 'text'}
      accessibilityLiveRegion={
        tone === 'error' ? 'assertive' : tone === 'warning' ? 'polite' : 'none'
      }
      style={[
        styles.banner,
        tone === 'error' && {
          backgroundColor: theme.dangerSurface,
          borderColor: theme.danger,
        },
        tone === 'success' && {
          backgroundColor: theme.successSurface,
          borderColor: theme.success,
        },
        tone === 'warning' && {
          backgroundColor: theme.warningSurface,
          borderColor: theme.warning,
        },
        style,
      ]}>
      <AppIcon name={resolvedIcon} size={17} tintColor={tintColor} />
      <ThemedText variant="footnote" color={textColor} style={styles.text}>
        {message}
      </ThemedText>
    </SurfaceCard>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two + 2,
    paddingHorizontal: Spacing.three + 2,
    paddingVertical: Spacing.three,
  },
  text: {
    flex: 1,
  },
});
