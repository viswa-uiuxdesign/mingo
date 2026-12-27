import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Radii, Spacing } from '@/constants/theme';

import { ThemedText } from '../themed-text';

export interface PhotoBadgeProps {
  label: string;
  style?: StyleProp<ViewStyle>;
}

/**
 * Crisp Airbnb-style light frosted overlay pill positioned on cover photos
 * across Explore cards, Hangout preview, and Trip preview.
 */
export function PhotoBadge({ label, style }: PhotoBadgeProps) {
  return (
    <View style={[styles.badge, style]}>
      <ThemedText variant="caption2" style={styles.text} numberOfLines={1}>
        {label}
      </ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    position: 'absolute',
    top: Spacing.three,
    left: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingVertical: 5,
    borderRadius: Radii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
  },
  text: {
    color: '#222222',
    fontWeight: '600',
  },
});
