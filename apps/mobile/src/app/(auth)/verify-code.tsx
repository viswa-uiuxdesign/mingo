import { OTP_LENGTH, otpCodeSchema } from '@mingo/shared';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { AppIcon, OtpInput, PillButton, SurfaceCard } from '@/components/ui';
import { Spacing, TouchTarget } from '@/constants/theme';
import { useAuth } from '@/features/auth/auth-context';
import { sendOtpCode, verifyOtpCode } from '@/features/auth/auth-service';
import { useTheme } from '@/hooks/use-theme';
import { isSupabaseConfigured } from '@/lib/supabase';

const RESEND_COOLDOWN_SECONDS = 30;

/**
 * Confirm account screen modeled directly after the Airbnb reference UI:
 * - Single rounded 6-dash OTP container
 * - Inline "Didn't get a code? Send again" underlined link
 * - Sticky bottom footer with full-width #E00B41 "Confirm" CTA
 */
export default function VerifyCodeScreen() {
  const theme = useTheme();
  const { pendingOtp, setPendingOtp, markSignedIn } = useAuth();

  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(RESEND_COOLDOWN_SECONDS);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  if (!pendingOtp) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: theme.background }]}>
        <View style={styles.content}>
          <ThemedText variant="title2">No verification in progress</ThemedText>
          <ThemedText variant="subhead" color="textSecondary">
            Go back to enter your phone number or email address.
          </ThemedText>
          <PillButton
            label="Back to sign in"
            onPress={() => router.replace('/(auth)/sign-in')}
          />
        </View>
      </SafeAreaView>
    );
  }

  const handleVerify = async () => {
    setError(null);
    setInfo(null);

    const parsed = otpCodeSchema.safeParse(code);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? `Enter all ${OTP_LENGTH} digits.`);
      return;
    }

    setVerifying(true);
    const res = await verifyOtpCode(
      pendingOtp.channel,
      pendingOtp.destination,
      parsed.data
    );
    setVerifying(false);

    if (!res.ok || !res.data) {
      setError(res.error ?? 'Incorrect or expired code. Please try again.');
      return;
    }

    await markSignedIn({
      userId: res.data.userId,
      authMethod: pendingOtp.channel,
      contactLabel: res.data.email ?? res.data.phone ?? pendingOtp.destination,
    });
    router.replace('/(onboarding)/setup-profile');
  };

  const handleResend = async () => {
    if (cooldown > 0 || resending) return;
    setError(null);
    setInfo(null);
    setResending(true);
    const res = await sendOtpCode(pendingOtp.channel, pendingOtp.destination);
    setResending(false);

    if (!res.ok) {
      setError(res.error ?? 'Unable to resend code right now.');
      return;
    }

    setPendingOtp({ ...pendingOtp, lastSentAt: Date.now() });
    setCooldown(RESEND_COOLDOWN_SECONDS);
    setInfo(`Sent a new ${OTP_LENGTH}-digit code.`);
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
          keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <ThemedText variant="title1" accessibilityRole="header">
              Enter your verification code
            </ThemedText>
            <ThemedText variant="subhead" color="textSecondary">
              We sent it to{' '}
              <ThemedText variant="subhead" color="text">
                {pendingOtp.destination}
              </ThemedText>
              .
            </ThemedText>
          </View>

          <OtpInput
            value={code}
            onChangeText={(digits) => {
              setCode(digits);
              if (error) setError(null);
            }}
            hasError={Boolean(error)}
          />

          {error ? (
            <View accessibilityRole="alert" style={styles.feedbackRow}>
              <AppIcon
                name="exclamationmark.circle.fill"
                size={15}
                tintColor={theme.danger}
              />
              <ThemedText variant="footnote" color="danger" style={styles.flex}>
                {error}
              </ThemedText>
            </View>
          ) : null}

          {info ? (
            <View accessibilityRole="summary" style={styles.feedbackRow}>
              <AppIcon name="checkmark.circle.fill" size={15} tintColor={theme.success} />
              <ThemedText variant="footnote" color="success" style={styles.flex}>
                {info}
              </ThemedText>
            </View>
          ) : null}

          <View style={styles.resendRow}>
            <ThemedText variant="subhead" color="textSecondary">
              Didn&apos;t get a code?{' '}
            </ThemedText>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: cooldown > 0 || resending }}
              disabled={cooldown > 0 || resending}
              onPress={handleResend}
              style={styles.resendLink}>
              <ThemedText
                variant="subhead"
                color={cooldown > 0 ? 'textSecondary' : 'text'}
                style={styles.underline}>
                {cooldown > 0 ? `Send again in ${cooldown}s` : 'Send again'}
              </ThemedText>
            </Pressable>
          </View>

          {!isSupabaseConfigured ? (
            <SurfaceCard>
              <ThemedText variant="caption1" color="textSecondary">
                Preview tip: Enter any 6 digits to continue, or 000000 to see the
                wrong-code error state.
              </ThemedText>
            </SurfaceCard>
          ) : null}
        </ScrollView>

        <View style={[styles.footer, { borderTopColor: theme.separator }]}>
          <PillButton
            label="Confirm"
            fullWidth
            disabled={code.length < OTP_LENGTH}
            loading={verifying}
            onPress={handleVerify}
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
    paddingHorizontal: Spacing.six,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.eight,
    gap: Spacing.four,
  },
  header: {
    gap: Spacing.two,
  },
  feedbackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  resendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  resendLink: {
    minHeight: TouchTarget.min - 12,
    justifyContent: 'center',
  },
  underline: {
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  footer: {
    paddingHorizontal: Spacing.six,
    paddingVertical: Spacing.four,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
