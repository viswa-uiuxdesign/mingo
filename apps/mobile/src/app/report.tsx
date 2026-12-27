import {
  REPORT_REASONS,
  type ReportReason,
  type ReportTargetType,
} from '@mingo/shared';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { AppIcon, Banner, PillButton, TextField } from '@/components/ui';
import { Radii, Spacing, TouchTarget } from '@/constants/theme';
import { useAuth } from '@/features/auth/auth-context';
import { submitReport } from '@/features/safety/safety-service';
import { useTheme } from '@/hooks/use-theme';

const VALID_TARGETS: ReportTargetType[] = ['user', 'post', 'plan', 'message'];

const TARGET_HEADINGS: Record<ReportTargetType, string> = {
  user: 'Report profile',
  post: 'Report post',
  plan: 'Report plan',
  message: 'Report message',
};

/**
 * Reusable moderation Report sheet (PRF-3).
 * Submits directly into the Supabase `reports` queue table (ready for Admin Panel).
 * Follows Apple HIG Sheets: leading close button, clear single action, confirmation state.
 */
export default function ReportSheetScreen() {
  const theme = useTheme();
  const { userId } = useAuth();
  const params = useLocalSearchParams<{
    targetType?: string;
    targetId?: string;
    targetLabel?: string;
  }>();

  const targetType: ReportTargetType = VALID_TARGETS.includes(
    params.targetType as ReportTargetType
  )
    ? (params.targetType as ReportTargetType)
    : 'user';
  const targetId = params.targetId ?? '';
  const targetLabel = params.targetLabel ?? '';

  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async () => {
    setError(null);
    if (!reason) {
      setError('Select a reason to submit your report.');
      return;
    }

    setSubmitting(true);
    const res = await submitReport({
      reporterId: userId,
      targetType,
      targetId,
      reason,
      details,
    });
    setSubmitting(false);

    if (!res.ok) {
      setError(res.error ?? 'Could not submit report. Please try again.');
      return;
    }

    setSubmitted(true);
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      <Stack.Screen
        options={{
          title: TARGET_HEADINGS[targetType],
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

      {submitted ? (
        <View style={styles.doneContainer}>
          <View style={[styles.doneIcon, { backgroundColor: theme.successSurface }]}>
            <AppIcon name="checkmark.shield.fill" size={34} tintColor={theme.success} />
          </View>
          <ThemedText variant="title2" style={styles.centered}>
            Report submitted
          </ThemedText>
          <ThemedText
            variant="subhead"
            color="textSecondary"
            style={[styles.centered, styles.doneCopy]}>
            Thank you for helping keep MinGo safe. A moderator will review this report
            from the Admin Panel queue.
          </ThemedText>
          <PillButton label="Done" fullWidth onPress={() => router.back()} />
        </View>
      ) : (
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.flex}>
          <ScrollView
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>
            <View style={styles.header}>
              <ThemedText variant="title2">What&apos;s going on?</ThemedText>
              <ThemedText variant="subhead" color="textSecondary">
                {targetLabel
                  ? `Your report about ${targetLabel} is confidential.`
                  : 'Your report is confidential and reviewed by our moderation team.'}
              </ThemedText>
            </View>

            <View style={[styles.reasonList, { borderTopColor: theme.separator }]}>
              {REPORT_REASONS.map((item) => {
                const selected = reason === item.id;
                return (
                  <Pressable
                    key={item.id}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected }}
                    onPress={() => {
                      setReason(item.id);
                      if (error) setError(null);
                    }}
                    style={[styles.reasonRow, { borderBottomColor: theme.separator }]}>
                    <ThemedText
                      variant="body"
                      style={selected ? styles.reasonSelected : undefined}>
                      {item.label}
                    </ThemedText>
                    <View
                      style={[
                        styles.radio,
                        {
                          borderColor: selected ? theme.text : theme.borderStrong,
                          borderWidth: selected ? 7 : 1.5,
                        },
                      ]}
                    />
                  </Pressable>
                );
              })}
            </View>

            <TextField
              label="Additional details (optional)"
              value={details}
              onChangeText={setDetails}
              placeholder="Share any context that helps our team review this."
              multiline
              maxLength={500}
              helperText={`${details.length}/500`}
            />

            {error ? <Banner tone="error" message={error} /> : null}
          </ScrollView>

          <View style={[styles.footer, { borderTopColor: theme.separator }]}>
            <PillButton
              label="Submit report"
              fullWidth
              disabled={!reason}
              loading={submitting}
              onPress={handleSubmit}
            />
          </View>
        </KeyboardAvoidingView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  closeButton: {
    width: TouchTarget.min,
    height: TouchTarget.min,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: Spacing.two,
  },
  content: {
    padding: Spacing.six,
    gap: Spacing.four,
  },
  header: {
    gap: Spacing.one,
  },
  reasonList: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  reasonRow: {
    minHeight: TouchTarget.min + 10,
    paddingVertical: Spacing.three,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
  },
  reasonSelected: {
    fontWeight: '600',
  },
  radio: {
    width: 22,
    height: 22,
    borderRadius: Radii.pill,
  },
  footer: {
    paddingHorizontal: Spacing.six,
    paddingVertical: Spacing.four,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  doneContainer: {
    flex: 1,
    padding: Spacing.six,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.four,
  },
  doneIcon: {
    width: 72,
    height: 72,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centered: {
    textAlign: 'center',
  },
  doneCopy: {
    maxWidth: 320,
    marginBottom: Spacing.two,
  },
});
