import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useRef } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { Radii, Shadows, Spacing, TouchTarget } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { ThemedText } from '../themed-text';
import { AppIcon } from './app-icon';

/**
 * Floating "Create" pill centered above the tab bar — mirrors Airbnb's floating
 * dark "Map" button while keeping Create strictly separate from the tab bar
 * per Apple HIG (Tab bars are for navigation, not actions).
 */
export function CreateActionButton({ floating = false }: { floating?: boolean }) {
  const theme = useTheme();
  const lastPressRef = useRef(0);

  const handlePress = () => {
    const now = Date.now();
    if (now - lastPressRef.current < 350) return;
    lastPressRef.current = now;
    if (Platform.OS !== 'web') {
      Haptics.selectionAsync().catch(() => {});
    }
    router.navigate('/create');
  };

  if (floating) {
    return (
      <View pointerEvents="box-none" style={styles.floatingWrap}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Create a hangout or trip"
          accessibilityHint="Opens a sheet to choose between creating a Hangout or a Trip."
          onPress={handlePress}
          style={({ pressed }) => [
            styles.floatingPill,
            Shadows.floating,
            {
              backgroundColor: theme.floatingPill,
              opacity: pressed ? 0.9 : 1,
              transform: [{ scale: pressed ? 0.97 : 1 }],
            },
          ]}>
          <ThemedText
            variant="subhead"
            style={[styles.label, { color: theme.floatingPillText }]}>
            Create
          </ThemedText>
          <AppIcon name="plus" size={16} weight="semibold" tintColor={theme.floatingPillText} />
        </Pressable>
      </View>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Create a hangout or trip"
      accessibilityHint="Opens a sheet to choose between creating a Hangout or a Trip."
      onPress={handlePress}
      style={({ pressed }) => [
        styles.inlineButton,
        {
          backgroundColor: theme.floatingPill,
          opacity: pressed ? 0.85 : 1,
        },
      ]}>
      <AppIcon name="plus" size={16} weight="semibold" tintColor={theme.floatingPillText} />
      <ThemedText
        variant="subhead"
        style={[styles.label, { color: theme.floatingPillText }]}>
        Create
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  floatingWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 18,
    alignItems: 'center',
    zIndex: 20,
  },
  floatingPill: {
    minHeight: TouchTarget.min,
    paddingHorizontal: Spacing.five,
    borderRadius: Radii.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.two,
  },
  inlineButton: {
    minHeight: TouchTarget.min,
    paddingHorizontal: Spacing.four,
    borderRadius: Radii.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.one + 2,
  },
  label: {
    fontWeight: '600',
  },
});
