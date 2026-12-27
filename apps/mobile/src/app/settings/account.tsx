import { router } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { PillButton, SurfaceCard } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { formatAuthMethodLabel, useAuth } from '@/features/auth/auth-context';
import { useTheme } from '@/hooks/use-theme';

export default function AccountSettingsScreen() {
  const theme = useTheme();
  const { draft, contactLabel, authMethod } = useAuth();

  return (
    <SafeAreaView
      edges={['bottom', 'left', 'right']}
      style={[styles.safe, { backgroundColor: theme.background }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={[styles.row, { borderBottomColor: theme.separator }]}>
          <ThemedText variant="caption1" color="textSecondary">
            Full name
          </ThemedText>
          <ThemedText variant="body">{draft.name || 'Not set'}</ThemedText>
        </View>

        <View style={[styles.row, { borderBottomColor: theme.separator }]}>
          <ThemedText variant="caption1" color="textSecondary">
            Username
          </ThemedText>
          <ThemedText variant="body">@{draft.username || 'member'}</ThemedText>
        </View>

        <View style={[styles.row, { borderBottomColor: theme.separator }]}>
          <ThemedText variant="caption1" color="textSecondary">
            Sign-in method
          </ThemedText>
          <ThemedText variant="body">{formatAuthMethodLabel(authMethod)}</ThemedText>
        </View>

        <View style={[styles.row, { borderBottomColor: theme.separator }]}>
          <ThemedText variant="caption1" color="textSecondary">
            {authMethod === 'phone' ? 'Phone number' : 'Email address'}
          </ThemedText>
          <ThemedText variant="body">{contactLabel ?? 'Not linked'}</ThemedText>
          {authMethod === 'apple' ? (
            <ThemedText variant="footnote" color="textSecondary">
              If you used Hide My Email, this private relay address forwards messages to
              your Apple Account email. Manage it in iOS Settings → Apple Account.
            </ThemedText>
          ) : null}
        </View>

        <SurfaceCard>
          <ThemedText variant="headline">No password needed</ThemedText>
          <ThemedText variant="footnote" color="textSecondary">
            MinGo uses one-time 6-digit codes, Google Sign-In, or Sign in with Apple
            (on iOS) to keep your account secure.
          </ThemedText>
        </SurfaceCard>

        <PillButton
          label="Edit profile"
          variant="outline"
          fullWidth
          onPress={() => router.push('/settings/edit-profile')}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  content: {
    padding: Spacing.six,
    gap: Spacing.four,
  },
  row: {
    paddingBottom: Spacing.four,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 4,
  },
});
