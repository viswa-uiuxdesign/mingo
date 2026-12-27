import { Pressable, StyleSheet, View } from 'react-native';

import { Radii, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { ThemedText } from '../themed-text';
import { AppIcon } from './app-icon';
import { SurfaceCard } from './surface-card';

export interface CapacityStepperProps {
  label: string;
  subtitle?: string;
  value: number;
  min?: number;
  max?: number;
  onChange: (next: number) => void;
}

/**
 * Reusable numeric stepper card used consistently across Hangout & Trip capacity settings.
 */
export function CapacityStepper({
  label,
  subtitle,
  value,
  min = 2,
  max = 500,
  onChange,
}: CapacityStepperProps) {
  const theme = useTheme();
  const canDec = value > min;
  const canInc = value < max;

  return (
    <SurfaceCard style={styles.card}>
      <View style={styles.copy}>
        <ThemedText variant="headline">{label}</ThemedText>
        {subtitle ? (
          <ThemedText variant="footnote" color="textSecondary">
            {subtitle}
          </ThemedText>
        ) : null}
      </View>

      <View style={styles.controls}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Decrease ${label}`}
          disabled={!canDec}
          onPress={() => onChange(Math.max(min, value - 1))}
          style={[
            styles.btn,
            {
              borderColor: canDec ? theme.borderStrong : theme.separator,
              opacity: canDec ? 1 : 0.35,
            },
          ]}>
          <AppIcon name="minus" size={16} tintColor={theme.text} />
        </Pressable>

        <ThemedText variant="title3" style={styles.value}>
          {value}
        </ThemedText>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Increase ${label}`}
          disabled={!canInc}
          onPress={() => onChange(Math.min(max, value + 1))}
          style={[
            styles.btn,
            {
              borderColor: canInc ? theme.borderStrong : theme.separator,
              opacity: canInc ? 1 : 0.35,
            },
          ]}>
          <AppIcon name="plus" size={16} tintColor={theme.text} />
        </Pressable>
      </View>
    </SurfaceCard>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
    padding: Spacing.four,
  },
  copy: {
    flex: 1,
    gap: 2,
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  btn: {
    width: 36,
    height: 36,
    borderRadius: Radii.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  value: {
    minWidth: 28,
    textAlign: 'center',
  },
});
