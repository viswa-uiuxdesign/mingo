import {
  ONBOARDING_MIN_INTERESTS,
  PLAN_CATEGORIES,
  interestsSelectionSchema,
} from '@mingo/shared';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { AppIcon, FilterChip, PillButton, StepProgress } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useAuth } from '@/features/auth/auth-context';
import { useTheme } from '@/hooks/use-theme';

export default function OnboardingInterestsScreen() {
  const theme = useTheme();
  const { draft, updateDraft } = useAuth();
  const [selected, setSelected] = useState<string[]>(draft.interests);
  const [error, setError] = useState<string | null>(null);

  const toggleInterest = (id: string) => {
    if (Platform.OS !== 'web') {
      Haptics.selectionAsync().catch(() => {});
    }
    setError(null);
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleContinue = () => {
    const parsed = interestsSelectionSchema.safeParse(selected);
    if (!parsed.success) {
      setError(
        parsed.error.issues[0]?.message ??
          `Pick at least ${ONBOARDING_MIN_INTERESTS} interests.`
      );
      return;
    }

    updateDraft({ interests: parsed.data });
    router.push('/(onboarding)/location');
  };

  const meetsMinimum = selected.length >= ONBOARDING_MIN_INTERESTS;

  return (
    <SafeAreaView
      edges={['bottom', 'left', 'right']}
      style={[styles.safe, { backgroundColor: theme.background }]}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}>
        <StepProgress current={2} total={4} />

        <View style={styles.header}>
          <ThemedText variant="largeTitle" accessibilityRole="header">
            Pick your interests
          </ThemedText>
          <ThemedText variant="subhead" color="textSecondary">
            Choose at least {ONBOARDING_MIN_INTERESTS} so we can personalize your For You
            feed and suggested plans.
          </ThemedText>
        </View>

        <View style={styles.countRow}>
          <AppIcon
            name={meetsMinimum ? 'checkmark.circle.fill' : 'circle'}
            size={16}
            tintColor={meetsMinimum ? theme.success : theme.textSecondary}
          />
          <ThemedText
            variant="footnote"
            color={meetsMinimum ? 'success' : 'textSecondary'}>
            {selected.length} selected ({ONBOARDING_MIN_INTERESTS} minimum)
          </ThemedText>
        </View>

        <View style={styles.grid}>
          {PLAN_CATEGORIES.map((category) => (
            <FilterChip
              key={category.id}
              label={category.label}
              selected={selected.includes(category.id)}
              onPress={() => toggleInterest(category.id)}
            />
          ))}
        </View>

        {error ? (
          <View accessibilityRole="alert" style={styles.errorRow}>
            <AppIcon
              name="exclamationmark.circle.fill"
              size={16}
              tintColor={theme.danger}
            />
            <ThemedText variant="footnote" color="danger">
              {error}
            </ThemedText>
          </View>
        ) : null}
      </ScrollView>

      <View style={[styles.footer, { borderTopColor: theme.separator }]}>
        <PillButton
          label={
            meetsMinimum
              ? 'Continue'
              : `Pick ${ONBOARDING_MIN_INTERESTS - selected.length} more`
          }
          fullWidth
          disabled={!meetsMinimum}
          onPress={handleContinue}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  content: {
    paddingHorizontal: Spacing.five,
    paddingTop: Spacing.two,
    paddingBottom: Spacing.six,
    gap: Spacing.four,
  },
  header: {
    gap: Spacing.two,
  },
  countRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two + 2,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  footer: {
    paddingHorizontal: Spacing.five,
    paddingVertical: Spacing.four,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
