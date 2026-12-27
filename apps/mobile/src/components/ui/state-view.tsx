import { StyleSheet, View, type ViewStyle } from 'react-native';

import { Radii, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { ThemedText } from '../themed-text';
import { AppIcon, type AppIconName } from './app-icon';
import { PillButton } from './pill-button';

export type AsyncStateKind = 'loading' | 'empty' | 'error' | 'offline';

export interface StateViewProps {
  kind: AsyncStateKind;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  style?: ViewStyle;
}

const ICON_MAP: Record<AsyncStateKind, AppIconName> = {
  loading: 'hourglass',
  empty: 'sparkles',
  error: 'exclamationmark.triangle.fill',
  offline: 'wifi.slash',
};

/**
 * Reusable loading / empty / error / offline view required on every MinGo flow.
 * Always pairs status icon + text label (never color alone).
 */
export function StateView({
  kind,
  title,
  description,
  actionLabel,
  onAction,
  style,
}: StateViewProps) {
  const theme = useTheme();
  const iconTint =
    kind === 'error'
      ? theme.danger
      : kind === 'offline'
        ? theme.warning
        : theme.textSecondary;

  return (
    <View
      accessibilityRole={kind === 'error' ? 'alert' : 'summary'}
      accessibilityLiveRegion={kind === 'error' || kind === 'offline' ? 'polite' : 'none'}
      style={[
        styles.container,
        { backgroundColor: theme.surface, borderColor: theme.border },
        style,
      ]}>
      <View
        style={[
          styles.iconCircle,
          {
            backgroundColor:
              kind === 'error'
                ? theme.dangerSurface
                : kind === 'offline'
                  ? theme.warningSurface
                  : theme.surfaceMuted,
          },
        ]}>
        <AppIcon
          name={ICON_MAP[kind]}
          size={24}
          tintColor={iconTint}
          weight="semibold"
        />
      </View>

      <ThemedText variant="headline" style={styles.centered}>
        {title}
      </ThemedText>

      <ThemedText
        variant="subhead"
        color="textSecondary"
        style={[styles.centered, styles.description]}>
        {description}
      </ThemedText>

      {actionLabel && onAction ? (
        <PillButton
          label={actionLabel}
          variant="secondary"
          onPress={onAction}
          style={[styles.action, { backgroundColor: theme.background }]}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: Radii.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: Spacing.six,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.one,
  },
  centered: {
    textAlign: 'center',
  },
  description: {
    maxWidth: 320,
  },
  action: {
    marginTop: Spacing.three,
  },
});
