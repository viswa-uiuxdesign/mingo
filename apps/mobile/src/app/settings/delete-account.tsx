import { router } from 'expo-router';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Banner, PillButton, TextField } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useAuth } from '@/features/auth/auth-context';
import { useTheme } from '@/hooks/use-theme';

const CONFIRM_WORD = 'DELETE';

const CONSEQUENCES = [
  'Your profile, avatar, username, interests, and notification preferences are permanently removed.',
  'Upcoming hangouts or trips you host are cancelled and confirmed participants are notified.',
  'Your mutual follows, saved plans, and pending join requests are deleted.',
  'This action cannot be undone.',
];

/**
 * In-app account deletion screen (required by Apple App Store & Google Play guidelines).
 * Calls `deleteAccount()` which triggers the `delete-account` Edge Function when Supabase is configured.
 */
export default function DeleteAccountScreen() {
  const theme = useTheme();
  const { contactLabel, deleteAccount } = useAuth();

  const [confirmation, setConfirmation] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canDelete = confirmation.trim().toUpperCase() === CONFIRM_WORD && !submitting;

  const handleDelete = async () => {
    setError(null);
    if (!canDelete) return;

    setSubmitting(true);
    const res = await deleteAccount();
    setSubmitting(false);

    if (!res.ok) {
      setError(res.error ?? 'Could not delete your account. Please try again.');
      return;
    }

    router.replace('/(auth)/welcome');
  };

  return (
    <SafeAreaView
      edges={['bottom', 'left', 'right']}
      style={[styles.safe, { backgroundColor: theme.background }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <Banner
            tone="error"
            icon="exclamationmark.triangle.fill"
            message={`Permanent action: deleting ${contactLabel ? `the account for ${contactLabel}` : 'your account'} immediately signs you out and removes your MinGo data.`}
          />

          <View style={styles.list}>
            <ThemedText variant="headline">What happens next</ThemedText>
            {CONSEQUENCES.map((line) => (
              <View key={line} style={styles.bulletRow}>
                <ThemedText variant="body" color="textSecondary">
                  •
                </ThemedText>
                <ThemedText variant="subhead" color="textSecondary" style={styles.flex}>
                  {line}
                </ThemedText>
              </View>
            ))}
          </View>

          <TextField
            label={`Type ${CONFIRM_WORD} to confirm`}
            value={confirmation}
            onChangeText={(text) => {
              setConfirmation(text);
              if (error) setError(null);
            }}
            placeholder={CONFIRM_WORD}
            autoCapitalize="characters"
            autoCorrect={false}
            helperText="Case-insensitive confirmation to prevent accidental deletion."
          />

          {error ? <Banner tone="error" message={error} /> : null}
        </ScrollView>

        <View style={[styles.footer, { borderTopColor: theme.separator }]}>
          <PillButton
            label="Permanently delete account"
            variant="destructive"
            fullWidth
            disabled={!canDelete}
            loading={submitting}
            onPress={handleDelete}
          />
          <PillButton
            label="Keep my account"
            variant="outline"
            fullWidth
            disabled={submitting}
            onPress={() => router.back()}
          />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  content: {
    padding: Spacing.six,
    gap: Spacing.five,
  },
  list: {
    gap: Spacing.two,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.two,
  },
  footer: {
    paddingHorizontal: Spacing.six,
    paddingVertical: Spacing.four,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: Spacing.three,
  },
});
