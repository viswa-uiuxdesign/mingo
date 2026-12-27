import { OTP_LENGTH } from '@mingo/shared';
import { useRef, type ComponentRef } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Radii, Spacing, TouchTarget } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { ThemedText } from '../themed-text';

export interface OtpInputProps {
  value: string;
  onChangeText: (digits: string) => void;
  hasError?: boolean;
  autoFocus?: boolean;
}

/**
 * 6-digit OTP input styled after the Airbnb reference UI:
 * A single rounded bordered container with 6 dash placeholders (`—`) inside,
 * powered by a transparent native TextInput with oneTimeCode/sms-otp autofill.
 */
export function OtpInput({
  value,
  onChangeText,
  hasError = false,
  autoFocus = true,
}: OtpInputProps) {
  const theme = useTheme();
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const digits = value.replace(/\D/g, '').slice(0, OTP_LENGTH);

  return (
    <Pressable
      accessible={false}
      onPress={() => inputRef.current?.focus()}
      style={styles.wrapper}>
      <TextInput
        ref={inputRef}
        value={digits}
        onChangeText={(text) => onChangeText(text.replace(/\D/g, '').slice(0, OTP_LENGTH))}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="sms-otp"
        maxLength={OTP_LENGTH}
        autoFocus={autoFocus}
        caretHidden
        accessibilityLabel={`Enter ${OTP_LENGTH}-digit verification code`}
        accessibilityHint="Supports SMS or email autofill."
        style={styles.hiddenInput}
      />

      <View
        pointerEvents="none"
        style={[
          styles.container,
          {
            backgroundColor: theme.surfaceElevated,
            borderColor: hasError ? theme.danger : theme.borderStrong,
            borderWidth: hasError ? 1.5 : 1,
          },
        ]}>
        {Array.from({ length: OTP_LENGTH }).map((_, index) => {
          const char = digits[index] ?? '';
          const isFocused =
            index === digits.length ||
            (digits.length === OTP_LENGTH && index === OTP_LENGTH - 1);
          return (
            <View key={index} style={styles.slot}>
              {char ? (
                <ThemedText variant="title2" style={styles.digit}>
                  {char}
                </ThemedText>
              ) : (
                <View
                  style={[
                    styles.dash,
                    {
                      backgroundColor: isFocused ? theme.text : theme.borderStrong,
                      height: isFocused ? 2 : 1.5,
                    },
                  ]}
                />
              )}
            </View>
          );
        })}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'relative',
  },
  hiddenInput: {
    position: 'absolute',
    opacity: 0,
    color: 'transparent',
    backgroundColor: 'transparent',
    fontSize: 1,
    width: '100%',
    height: TouchTarget.min + 12,
    zIndex: 2,
  },
  container: {
    minHeight: TouchTarget.min + 12,
    borderRadius: Radii.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-evenly',
    paddingHorizontal: Spacing.four,
  },
  slot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    height: 36,
  },
  digit: {
    fontVariant: ['tabular-nums'],
  },
  dash: {
    width: 14,
    borderRadius: 2,
  },
});
