import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { AppIcon, PillButton, SurfaceCard } from '@/components/ui';
import { Radii, Spacing } from '@/constants/theme';
import { useAuth } from '@/features/auth/auth-context';
import { useTheme } from '@/hooks/use-theme';

export default function OnboardingSuccessScreen() {
  const theme = useTheme();
  const { draft, completeOnboarding } = useAuth();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFinish = async () => {
    setError(null);
    setSaving(true);
    const res = await completeOnboarding();
    setSaving(false);

    if (!res.ok) {
      setError(res.error ?? 'Could not save your profile. Please try again.');
      return;
    }

    router.replace('/(tabs)');
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.background }]}>
      <View style={styles.body}>
        <View style={[styles.badge, { backgroundColor: theme.successSurface }]}>
          <AppIcon name="checkmark.circle.fill" size={40} tintColor={theme.success} />
        </View>

        <View style={styles.copy}>
          <ThemedText variant="largeTitle" style={styles.centered} accessibilityRole="header">
            You are all set{draft.name ? `, ${draft.name.split(' ')[0]}` : ''}
          </ThemedText>
          <ThemedText variant="body" color="textSecondary" style={styles.centered}>
            Welcome to MinGo. Start exploring hangouts, trips, and people near you.
          </ThemedText>
        </View>

        <SurfaceCard style={styles.summary}>
          <ThemedText variant="footnote" color="textSecondary">
            Handle: <ThemedText variant="footnote">@{draft.username || 'member'}</ThemedText>
          </ThemedText>
          <ThemedText variant="footnote" color="textSecondary">
            City: <ThemedText variant="footnote">{draft.city || 'Not set'}</ThemedText>
          </ThemedText>
          <ThemedText variant="footnote" color="textSecondary">
            Interests:{' '}
            <ThemedText variant="footnote">{draft.interests.length} selected</ThemedText>
          </ThemedText>
        </SurfaceCard>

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
      </View>

      <View style={[styles.footer, { borderTopColor: theme.separator }]}>
        <PillButton
          label="Explore MinGo"
          fullWidth
          loading={saving}
          onPress={handleFinish}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  body: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.five,
    gap: Spacing.five,
  },
  badge: {
    width: 80,
    height: 80,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: {
    gap: Spacing.two,
    alignItems: 'center',
  },
  centered: {
    textAlign: 'center',
  },
  summary: {
    width: '100%',
    gap: Spacing.one + 2,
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
