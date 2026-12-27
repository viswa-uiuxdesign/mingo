import { StyleSheet, View } from 'react-native';

import { Radii, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { ThemedText } from '../themed-text';

export interface StepProgressProps {
  current: number;
  total: number;
}

export function StepProgress({ current, total }: StepProgressProps) {
  const theme = useTheme();
  const ratio = Math.min(1, Math.max(0, current / total));

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`Onboarding step ${current} of ${total}`}
      accessibilityValue={{ min: 1, max: total, now: current }}
      style={styles.container}>
      <View style={[styles.track, { backgroundColor: theme.surfaceMuted }]}>
        <View
          style={[
            styles.fill,
            { backgroundColor: theme.accent, width: `${Math.round(ratio * 100)}%` },
          ]}
        />
      </View>
      <ThemedText variant="caption1" color="textSecondary" style={styles.label}>
        Step {current} of {total}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.one + 2,
  },
  track: {
    height: 4,
    borderRadius: Radii.pill,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: Radii.pill,
  },
  label: {
    fontVariant: ['tabular-nums'],
  },
});
