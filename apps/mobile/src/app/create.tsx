import { Image, type ImageProps } from 'expo-image';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { AppIcon, PillButton, SurfaceCard } from '@/components/ui';
import { Radii, Spacing, TouchTarget } from '@/constants/theme';
import { usePlans } from '@/features/plans/plans-context';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { useTheme } from '@/hooks/use-theme';

interface PlanOption {
  id: 'hangout' | 'trip' | 'post';
  title: string;
  description: string;
  meta: string;
  image: ImageProps['source'];
}

const OPTIONS: PlanOption[] = [
  {
    id: 'hangout',
    title: 'Hangout',
    description: 'A meet-up lasting a few hours at a public meeting point.',
    meta: 'Public or private · Auto or host approval',
    image: require('@/assets/images/illus_host_plan.jpg'),
  },
  {
    id: 'trip',
    title: 'Trip',
    description: 'A multi-day plan with ordered destinations and a day-wise itinerary.',
    meta: 'Itinerary · Group chat · Participant approval',
    image: require('@/assets/images/illus_empty_plans.jpg'),
  },
  {
    id: 'post',
    title: 'Post',
    description: 'Share a photo, favorite local spot, or idea with the community.',
    meta: 'Feed · Likes & saves · Place tag',
    image: require('@/assets/images/hangout_cafe.jpg'),
  },
];

/**
 * Custom Airbnb-editorial bottom sheet rendered in a transparentModal so it
 * opens immediately on Android and iOS without react-native-screens formSheet
 * fragment stalls or wedge states after router.replace().
 */
export default function CreateSheetScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const { hasActiveDraft, hasActiveTripDraft } = usePlans();
  const [selected, setSelected] = useState<'hangout' | 'trip' | 'post' | null>(null);

  const closingRef = useRef(false);
  const progress = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;

  useEffect(() => {
    if (reducedMotion) {
      progress.setValue(1);
      return;
    }
    Animated.timing(progress, {
      toValue: 1,
      duration: 210,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [progress, reducedMotion]);

  const dismiss = useCallback(
    (afterClose?: () => void) => {
      if (closingRef.current) return;
      closingRef.current = true;

      const finish = () => {
        if (afterClose) {
          afterClose();
        } else {
          router.back();
        }
      };

      if (reducedMotion) {
        finish();
        return;
      }

      Animated.timing(progress, {
        toValue: 0,
        duration: 150,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }).start(() => finish());
    },
    [progress, reducedMotion]
  );

  const handleContinue = () => {
    if (selected === 'hangout') {
      dismiss(() => router.replace('/hangouts/new'));
      return;
    }
    if (selected === 'trip') {
      dismiss(() => router.replace('/trips/new'));
      return;
    }
    if (selected === 'post') {
      dismiss(() => router.replace('/posts/new'));
      return;
    }
    dismiss();
  };

  const backdropOpacity = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
  });

  const translateY = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [420, 0],
  });

  return (
    <View style={styles.overlay}>
      <Animated.View style={[styles.backdrop, { opacity: backdropOpacity }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close create sheet"
          style={StyleSheet.absoluteFill}
          onPress={() => dismiss()}
        />
      </Animated.View>

      <Animated.View
        style={[
          styles.sheet,
          {
            backgroundColor: theme.background,
            paddingBottom: Math.max(insets.bottom, Spacing.three),
            transform: [{ translateY }],
          },
        ]}>
        <View style={styles.grabberWrap}>
          <View style={[styles.grabber, { backgroundColor: theme.border }]} />
        </View>

        <View style={[styles.header, { borderBottomColor: theme.separator }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close"
            onPress={() => dismiss()}
            style={({ pressed }) => [styles.closeButton, { opacity: pressed ? 0.6 : 1 }]}>
            <AppIcon name="xmark" size={20} weight="semibold" tintColor={theme.text} />
          </Pressable>
          <ThemedText variant="headline" accessibilityRole="header">
            Create
          </ThemedText>
          <View style={styles.headerSpacer} />
        </View>

        <ScrollView
          contentContainerStyle={styles.container}
          bounces={false}
          showsVerticalScrollIndicator={false}>
          <ThemedText variant="title2">What would you like to share?</ThemedText>
          <ThemedText variant="subhead" color="textSecondary">
            Start a plan or post a discovery to your local community.
          </ThemedText>

          <View style={styles.options}>
            {OPTIONS.map((option) => {
              const isSelected = selected === option.id;
              return (
                <Pressable
                  key={option.id}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: isSelected }}
                  accessibilityLabel={option.title}
                  onPress={() => setSelected(option.id)}
                  style={({ pressed }) => [
                    styles.optionCard,
                    {
                      backgroundColor: theme.surfaceElevated,
                      borderColor: isSelected ? theme.text : theme.border,
                      borderWidth: isSelected ? 2 : 1,
                      opacity: pressed ? 0.88 : 1,
                    },
                  ]}>
                  <View style={styles.optionCopy}>
                    <ThemedText variant="headline">{option.title}</ThemedText>
                    <ThemedText variant="subhead" color="textSecondary">
                      {option.description}
                    </ThemedText>
                    <ThemedText variant="caption1" color="textSecondary">
                      {option.meta}
                    </ThemedText>
                  </View>
                  <View style={styles.thumbWrap}>
                    <Image
                      source={option.image}
                      style={styles.thumb}
                      contentFit="cover"
                      cachePolicy="memory-disk"
                      transition={0}
                    />
                  </View>
                </Pressable>
              );
            })}
          </View>

          {selected === 'hangout' && hasActiveDraft ? (
            <SurfaceCard>
              <ThemedText variant="footnote" color="textSecondary">
                You have an auto-saved hangout draft ready to resume.
              </ThemedText>
            </SurfaceCard>
          ) : selected === 'trip' && hasActiveTripDraft ? (
            <SurfaceCard>
              <ThemedText variant="footnote" color="textSecondary">
                You have an auto-saved trip draft ready to resume.
              </ThemedText>
            </SurfaceCard>
          ) : null}
        </ScrollView>

        <View style={[styles.footer, { borderTopColor: theme.separator }]}>
          <PillButton
            label={
              selected === 'hangout'
                ? hasActiveDraft
                  ? 'Resume hangout draft'
                  : 'Continue to Hangout'
                : selected === 'trip'
                  ? hasActiveTripDraft
                    ? 'Resume trip draft'
                    : 'Continue to Trip'
                  : selected === 'post'
                    ? 'Continue to Post'
                    : 'Choose an option'
            }
            fullWidth
            disabled={!selected}
            onPress={handleContinue}
          />
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.42)',
  },
  sheet: {
    maxHeight: '88%',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    overflow: 'hidden',
  },
  grabberWrap: {
    alignItems: 'center',
    paddingTop: Spacing.two + 2,
    paddingBottom: Spacing.one,
  },
  grabber: {
    width: 36,
    height: 4,
    borderRadius: 2,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.two,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  closeButton: {
    width: TouchTarget.min,
    height: TouchTarget.min,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerSpacer: {
    width: TouchTarget.min,
    height: TouchTarget.min,
  },
  container: {
    paddingHorizontal: Spacing.six,
    paddingVertical: Spacing.four,
    gap: Spacing.two + 2,
  },
  options: {
    gap: Spacing.three,
    marginTop: Spacing.two,
  },
  optionCard: {
    borderRadius: Radii.lg,
    padding: Spacing.four,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.four,
    minHeight: 100,
  },
  optionCopy: {
    flex: 1,
    gap: 2,
  },
  thumbWrap: {
    width: 72,
    height: 72,
    borderRadius: Radii.md,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
  },
  thumb: {
    width: '100%',
    height: '100%',
  },
  footer: {
    paddingHorizontal: Spacing.six,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.two,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
