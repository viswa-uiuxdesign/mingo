import { Image } from 'expo-image';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Radii } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { AppIcon } from './app-icon';

export interface AvatarProps {
  uri?: string | null;
  size?: number;
  iconSize?: number;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

/**
 * Consistent circular avatar across all profiles, cards, search rows,
 * attendee rosters, and community feeds.
 */
export function Avatar({
  uri,
  size = 44,
  iconSize,
  style,
  accessibilityLabel,
}: AvatarProps) {
  const theme = useTheme();
  const resolvedIconSize = iconSize ?? Math.round(size * 0.48);

  return (
    <View
      accessibilityLabel={accessibilityLabel}
      style={[
        styles.circle,
        {
          width: size,
          height: size,
          backgroundColor: theme.surfaceMuted,
        },
        style,
      ]}>
      {uri ? (
        <Image source={{ uri }} style={styles.image} contentFit="cover" />
      ) : (
        <AppIcon
          name="person.fill"
          size={resolvedIconSize}
          tintColor={theme.textSecondary}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  image: {
    width: '100%',
    height: '100%',
  },
});
