import { Image, type ImageProps } from 'expo-image';
import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { AppIcon, PillButton, SurfaceCard } from '@/components/ui';
import { Radii, Spacing, TouchTarget } from '@/constants/theme';
import { usePlans } from '@/features/plans/plans-context';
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
 * Create sheet matching Airbnb modal style + Apple HIG Sheets:
 * Leading close ("×"), matte 3D miniature option cards, sticky #E00B41 CTA.
 */
export default function CreateSheetScreen() {
  const theme = useTheme();
  const { hasActiveDraft, hasActiveTripDraft } = usePlans();
  const [selected, setSelected] = useState<'hangout' | 'trip' | 'post' | null>(null);

  const handleContinue = () => {
    if (selected === 'hangout') {
      router.replace('/hangouts/new');
      return;
    }
    if (selected === 'trip') {
      router.replace('/trips/new');
      return;
    }
    if (selected === 'post') {
      router.replace('/posts/new');
      return;
    }
    router.back();
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      <Stack.Screen
        options={{
          title: 'Create',
          headerLeft: () => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              onPress={() => router.back()}
              style={styles.closeButton}>
              <AppIcon name="xmark" size={20} weight="semibold" tintColor={theme.text} />
            </Pressable>
          ),
        }}
      />

      <ScrollView contentContainerStyle={styles.container}>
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
                  <Image source={option.image} style={styles.thumb} contentFit="cover" />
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
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  container: {
    padding: Spacing.six,
    gap: Spacing.three,
    flexGrow: 1,
  },
  closeButton: {
    width: TouchTarget.min,
    height: TouchTarget.min,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: Spacing.two,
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
    minHeight: 104,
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
    paddingVertical: Spacing.four,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
