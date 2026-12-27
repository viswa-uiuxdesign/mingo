import { router, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { useAuth } from '@/features/auth/auth-context';
import { completeOAuthFromUrl } from '@/features/auth/auth-service';
import { useTheme } from '@/hooks/use-theme';
import { supabase } from '@/lib/supabase';

WebBrowser.maybeCompleteAuthSession();

export default function OAuthCallbackScreen() {
  const theme = useTheme();
  const params = useLocalSearchParams<{
    code?: string;
    error?: string;
    error_description?: string;
  }>();
  const { markSignedIn } = useAuth();
  const handledRef = useRef(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (handledRef.current) return;
    handledRef.current = true;

    async function handleCallback() {
      const errParam = params.error_description ?? params.error;
      if (errParam) {
        setErrorMessage(String(errParam));
        return;
      }

      if (params.code) {
        const res = await completeOAuthFromUrl(`mingo://auth/callback?code=${encodeURIComponent(String(params.code))}`);
        if (res.ok && res.data) {
          await markSignedIn({
            userId: res.data.userId,
            authMethod: 'google',
            contactLabel: res.data.email ?? null,
            name: res.data.name,
          });
          router.replace('/(onboarding)/setup-profile');
          return;
        }
        setErrorMessage(res.error ?? 'Could not complete Google Sign-In.');
        return;
      }

      // If openAuthSessionAsync already completed the session, continue automatically.
      if (supabase) {
        const existing = await supabase.auth.getSession();
        const user = existing.data.session?.user;
        if (user) {
          await markSignedIn({
            userId: user.id,
            authMethod: 'google',
            contactLabel: user.email ?? null,
            name:
              (user.user_metadata?.full_name as string | undefined) ??
              (user.user_metadata?.name as string | undefined) ??
              null,
          });
          router.replace('/(onboarding)/setup-profile');
          return;
        }
      }

      router.replace('/(auth)/sign-in');
    }

    handleCallback().catch(() => {
      setErrorMessage('Could not finish signing in. Please try again.');
    });
  }, [markSignedIn, params.code, params.error, params.error_description]);

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      {errorMessage ? (
        <>
          <ThemedText variant="headline" style={styles.center}>
            Sign-in interrupted
          </ThemedText>
          <ThemedText
            variant="subhead"
            style={[styles.center, { color: theme.textSecondary }]}>
            {errorMessage}
          </ThemedText>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back to sign in"
            onPress={() => router.replace('/(auth)/sign-in')}
            style={[styles.button, { backgroundColor: theme.tint }]}>
            <ThemedText variant="headline" style={styles.buttonText}>
              Back to Sign In
            </ThemedText>
          </Pressable>
        </>
      ) : (
        <>
          <ActivityIndicator size="large" color={theme.tint} />
          <ThemedText
            variant="subhead"
            style={[styles.center, { color: theme.textSecondary }]}>
            Completing sign-in…
          </ThemedText>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 12,
  },
  center: {
    textAlign: 'center',
  },
  button: {
    marginTop: 8,
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 12,
  },
  buttonText: {
    color: '#FFFFFF',
  },
});
