import { GlassView, isLiquidGlassAvailable, type GlassStyle } from 'expo-glass-effect';
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

export interface GlassSurfaceProps {
  children: React.ReactNode;
  variant?: GlassStyle;
  isInteractive?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * Floating Liquid Glass wrapper strictly for navigation & interactive controls
 * (search pill, filter button, floating Create pill, media overlay badges).
 * Never use inside the content layer per Apple HIG (Materials).
 *
 * - iOS 26+: renders native Liquid Glass via expo-glass-effect
 * - Android & Web: renders crisp frosted translucent fallback with subtle border
 */
export function GlassSurface({
  children,
  variant = 'regular',
  isInteractive = false,
  style,
}: GlassSurfaceProps) {
  const theme = useTheme();
  const canUseNativeGlass = Platform.OS === 'ios' && isLiquidGlassAvailable();

  if (canUseNativeGlass) {
    return (
      <GlassView
        glassEffectStyle={variant}
        isInteractive={isInteractive}
        colorScheme="auto"
        style={[
          styles.base,
          { borderColor: theme.glassBorder, borderWidth: StyleSheet.hairlineWidth },
          style,
        ]}>
        {children}
      </GlassView>
    );
  }

  return (
    <View
      style={[
        styles.base,
        {
          backgroundColor:
            variant === 'clear' ? 'rgba(20, 20, 19, 0.42)' : theme.glassTintLight,
          borderColor: theme.glassBorder,
          borderWidth: 1,
        },
        Platform.OS === 'web'
          ? ({
              backdropFilter: variant === 'clear' ? 'blur(12px)' : 'blur(20px) saturate(180%)',
              WebkitBackdropFilter:
                variant === 'clear' ? 'blur(12px)' : 'blur(20px) saturate(180%)',
            } as unknown as ViewStyle)
          : undefined,
        style,
      ]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    overflow: 'hidden',
  },
});
