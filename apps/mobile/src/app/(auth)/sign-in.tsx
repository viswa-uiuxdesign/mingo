import { emailSchema, phoneSchema } from '@mingo/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppleSignInButton } from '@/components/auth/apple-sign-in-button';
import { GoogleSignInButton } from '@/components/auth/google-sign-in-button';
import { ThemedText } from '@/components/themed-text';
import { AppIcon, PillButton, SurfaceCard } from '@/components/ui';
import { Fonts, Radii, Spacing, TouchTarget, TypeScale } from '@/constants/theme';
import { useAuth } from '@/features/auth/auth-context';
import {
  sendOtpCode,
  signInWithApple,
  signInWithGoogle,
} from '@/features/auth/auth-service';
import { useTheme } from '@/hooks/use-theme';
import { isSupabaseConfigured } from '@/lib/supabase';

/**
 * Auth screen modeled directly after the Airbnb reference UI:
 * - Grouped stacked bordered container (Country/Region + Phone number)
 * - Full-width #E00B41 "Continue" CTA
 * - Crisp outlined social buttons with left-aligned icon & centered label
 * - Sign in with Apple shown on iOS ONLY per owner decision
 */
export default function SignInScreen() {
  const theme = useTheme();
  const { setPendingOtp, markSignedIn } = useAuth();

  const [channel, setChannel] = useState<'phone' | 'email'>('phone');
  const [countryCode, setCountryCode] = useState('+91');
  const [phoneDigits, setPhoneDigits] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [socialError, setSocialError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [socialLoading, setSocialLoading] = useState<'google' | 'apple' | null>(null);

  const webNoOutline =
    Platform.OS === 'web' ? ({ outlineStyle: 'none' } as never) : undefined;

  const handleSendCode = async () => {
    setError(null);
    setSocialError(null);

    let destination = '';
    if (channel === 'phone') {
      const normalizedCode = countryCode.trim().startsWith('+')
        ? countryCode.trim()
        : `+${countryCode.trim()}`;
      destination = `${normalizedCode}${phoneDigits.replace(/\D/g, '')}`;
      const result = phoneSchema.safeParse(destination);
      if (!result.success) {
        setError(result.error.issues[0]?.message ?? 'Enter a valid phone number.');
        return;
      }
    } else {
      destination = email.trim().toLowerCase();
      const result = emailSchema.safeParse(destination);
      if (!result.success) {
        setError(result.error.issues[0]?.message ?? 'Enter a valid email address.');
        return;
      }
    }

    setSubmitting(true);
    const res = await sendOtpCode(channel, destination);
    setSubmitting(false);

    if (!res.ok) {
      setError(res.error ?? 'Could not send verification code.');
      return;
    }

    setPendingOtp({ channel, destination, lastSentAt: Date.now() });
    router.push('/(auth)/verify-code');
  };

  const handleGoogle = async () => {
    setSocialError(null);
    setSocialLoading('google');
    const res = await signInWithGoogle();
    setSocialLoading(null);

    if (!res.ok || !res.data) {
      setSocialError(res.error ?? 'Google Sign-In failed.');
      return;
    }

    await markSignedIn({
      userId: res.data.userId,
      authMethod: 'google',
      contactLabel: res.data.email ?? null,
      name: res.data.name,
    });
    router.replace('/(onboarding)/setup-profile');
  };

  const handleApple = async () => {
    setSocialError(null);
    setSocialLoading('apple');
    const res = await signInWithApple();
    setSocialLoading(null);

    if (!res.ok || !res.data) {
      setSocialError(res.error ?? 'Sign in with Apple failed.');
      return;
    }

    await markSignedIn({
      userId: res.data.userId,
      authMethod: 'apple',
      contactLabel: res.data.email ?? null,
      name: res.data.name,
    });
    router.replace('/(onboarding)/setup-profile');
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
          <ThemedText variant="title2" accessibilityRole="header">
            Log in or sign up
          </ThemedText>

          {/* Airbnb-style stacked grouped input */}
          {channel === 'phone' ? (
            <View
              style={[
                styles.groupedBox,
                {
                  backgroundColor: theme.surfaceElevated,
                  borderColor: error ? theme.danger : theme.borderStrong,
                },
              ]}>
              <View
                style={[
                  styles.groupedTop,
                  { borderBottomColor: error ? theme.danger : theme.borderStrong },
                ]}>
                <ThemedText variant="caption1" color="textSecondary">
                  Country/Region
                </ThemedText>
                <View style={styles.countryRow}>
                  <ThemedText variant="body" style={styles.countryLabel}>
                    India ({countryCode || '+91'})
                  </ThemedText>
                  <TextInput
                    value={countryCode}
                    onChangeText={setCountryCode}
                    keyboardType="phone-pad"
                    maxLength={5}
                    accessibilityLabel="Country code"
                    style={[
                      styles.codeEdit,
                      TypeScale.subhead,
                      { color: theme.textSecondary, fontFamily: Fonts.sans },
                      webNoOutline,
                    ]}
                  />
                </View>
              </View>
              <View style={styles.groupedBottom}>
                <TextInput
                  value={phoneDigits}
                  onChangeText={(text) => {
                    setPhoneDigits(text);
                    if (error) setError(null);
                  }}
                  keyboardType="phone-pad"
                  textContentType="telephoneNumber"
                  autoComplete="tel"
                  placeholder="Phone number"
                  placeholderTextColor={theme.textSecondary}
                  accessibilityLabel="Phone number"
                  returnKeyType="done"
                  onSubmitEditing={handleSendCode}
                  style={[
                    styles.groupedInput,
                    TypeScale.body,
                    { color: theme.text, fontFamily: Fonts.sans },
                    webNoOutline,
                  ]}
                />
              </View>
            </View>
          ) : (
            <View
              style={[
                styles.groupedBox,
                {
                  backgroundColor: theme.surfaceElevated,
                  borderColor: error ? theme.danger : theme.borderStrong,
                },
              ]}>
              <View style={styles.emailBox}>
                <ThemedText variant="caption1" color="textSecondary">
                  Email
                </ThemedText>
                <TextInput
                  value={email}
                  onChangeText={(text) => {
                    setEmail(text);
                    if (error) setError(null);
                  }}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  textContentType="emailAddress"
                  autoComplete="email"
                  placeholder="you@example.com"
                  placeholderTextColor={theme.textSecondary}
                  accessibilityLabel="Email address"
                  returnKeyType="done"
                  onSubmitEditing={handleSendCode}
                  style={[
                    styles.groupedInput,
                    TypeScale.body,
                    { color: theme.text, fontFamily: Fonts.sans },
                    webNoOutline,
                  ]}
                />
              </View>
            </View>
          )}

          {error ? (
            <View accessibilityRole="alert" style={styles.errorRow}>
              <AppIcon
                name="exclamationmark.circle.fill"
                size={15}
                tintColor={theme.danger}
              />
              <ThemedText variant="footnote" color="danger" style={styles.flex}>
                {error}
              </ThemedText>
            </View>
          ) : (
            <ThemedText variant="caption1" color="textSecondary">
              We&apos;ll send a 6-digit code to confirm your account. No passwords needed.
            </ThemedText>
          )}

          <PillButton
            label="Continue"
            fullWidth
            loading={submitting}
            disabled={socialLoading !== null}
            onPress={handleSendCode}
          />

          <View style={styles.dividerRow}>
            <View style={[styles.dividerLine, { backgroundColor: theme.separator }]} />
            <ThemedText variant="caption1" color="textSecondary">
              or
            </ThemedText>
            <View style={[styles.dividerLine, { backgroundColor: theme.separator }]} />
          </View>

          <View style={styles.socialButtons}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                channel === 'phone' ? 'Continue with email' : 'Continue with phone'
              }
              onPress={() => {
                setChannel(channel === 'phone' ? 'email' : 'phone');
                setError(null);
              }}
              style={({ pressed }) => [
                styles.outlineButton,
                {
                  backgroundColor: theme.surfaceElevated,
                  borderColor: theme.text,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}>
              <View style={styles.iconSlot}>
                <AppIcon
                  name={channel === 'phone' ? 'envelope' : 'phone'}
                  size={18}
                  tintColor={theme.text}
                />
              </View>
              <ThemedText variant="subhead" style={styles.outlineLabel}>
                {channel === 'phone' ? 'Continue with email' : 'Continue with phone'}
              </ThemedText>
            </Pressable>

            <AppleSignInButton
              onPress={handleApple}
              disabled={submitting || socialLoading !== null}
            />

            <GoogleSignInButton
              onPress={handleGoogle}
              loading={socialLoading === 'google'}
              disabled={submitting || socialLoading === 'apple'}
            />
          </View>

          {socialError ? (
            <View accessibilityRole="alert" style={styles.errorRow}>
              <AppIcon
                name="exclamationmark.circle.fill"
                size={15}
                tintColor={theme.danger}
              />
              <ThemedText variant="footnote" color="danger" style={styles.flex}>
                {socialError}
              </ThemedText>
            </View>
          ) : null}

          {!isSupabaseConfigured ? (
            <SurfaceCard>
              <ThemedText variant="caption1" color="textSecondary">
                Preview mode: Supabase keys are not connected yet. Any valid input and
                6-digit code (except 000000) continues onboarding locally.
              </ThemedText>
            </SurfaceCard>
          ) : null}
        </ScrollView>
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
    paddingHorizontal: Spacing.six,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.eight,
    gap: Spacing.four,
  },
  groupedBox: {
    borderRadius: Radii.md,
    borderWidth: 1,
    overflow: 'hidden',
  },
  groupedTop: {
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.two + 2,
    borderBottomWidth: 1,
    gap: 2,
  },
  countryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  countryLabel: {
    flex: 1,
  },
  codeEdit: {
    minWidth: 54,
    textAlign: 'right',
    paddingVertical: 2,
  },
  groupedBottom: {
    paddingHorizontal: Spacing.four,
    minHeight: TouchTarget.min + 10,
    justifyContent: 'center',
  },
  emailBox: {
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.two + 2,
    minHeight: TouchTarget.min + 14,
    justifyContent: 'center',
  },
  groupedInput: {
    minHeight: 30,
    paddingVertical: 0,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.one,
  },
  dividerLine: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
  },
  socialButtons: {
    gap: Spacing.three,
  },
  outlineButton: {
    width: '100%',
    height: TouchTarget.min + 6,
    borderRadius: Radii.sm + 2,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.four,
    position: 'relative',
  },
  iconSlot: {
    position: 'absolute',
    left: Spacing.four,
    width: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  outlineLabel: {
    fontWeight: '600',
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
});
