import {
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';

import { Fonts, Radii, Spacing, TouchTarget, TypeScale } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { ThemedText } from '../themed-text';
import { AppIcon } from './app-icon';

export interface TextFieldProps extends TextInputProps {
  label: string;
  helperText?: string;
  error?: string | null;
  leadingPrefix?: string;
  onClear?: () => void;
}

/**
 * HIG-compliant labeled text field:
 * - Always displays a persistent label above the input (not placeholder alone)
 * - Minimum 44 pt touch target height
 * - Trailing clear button
 * - Pairs error icon + text (never relies on color alone)
 */
export function TextField({
  label,
  helperText,
  error,
  leadingPrefix,
  onClear,
  value,
  multiline = false,
  style,
  ...rest
}: TextFieldProps) {
  const theme = useTheme();
  const hasValue = typeof value === 'string' && value.length > 0;
  const showCustomClear = Boolean(onClear && hasValue && !multiline && Platform.OS !== 'ios');

  return (
    <View style={styles.wrapper}>
      <ThemedText variant="subhead" style={styles.label}>
        {label}
      </ThemedText>

      <View
        style={[
          styles.field,
          multiline && styles.multilineField,
          {
            backgroundColor: theme.surfaceElevated,
            borderColor: error ? theme.danger : theme.borderStrong,
          },
        ]}>
        {leadingPrefix ? (
          <ThemedText variant="body" color="textSecondary" style={styles.prefix}>
            {leadingPrefix}
          </ThemedText>
        ) : null}

        <TextInput
          value={value}
          multiline={multiline}
          allowFontScaling
          placeholderTextColor={theme.textSecondary}
          clearButtonMode={!multiline && onClear ? 'while-editing' : 'never'}
          accessibilityLabel={label}
          style={[
            styles.input,
            multiline && styles.multilineInput,
            TypeScale.body,
            { color: theme.text, fontFamily: Fonts.sans },
            Platform.OS === 'web' ? ({ outlineStyle: 'none' } as never) : undefined,
            style,
          ]}
          {...rest}
        />

        {showCustomClear ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Clear ${label}`}
            hitSlop={8}
            onPress={onClear}
            style={styles.clearButton}>
            <AppIcon
              name="xmark.circle.fill"
              size={18}
              tintColor={theme.textSecondary}
            />
          </Pressable>
        ) : null}
      </View>

      {error ? (
        <View accessibilityRole="alert" style={styles.feedbackRow}>
          <AppIcon
            name="exclamationmark.circle.fill"
            size={14}
            tintColor={theme.danger}
          />
          <ThemedText variant="footnote" color="danger" style={styles.feedbackText}>
            {error}
          </ThemedText>
        </View>
      ) : helperText ? (
        <ThemedText variant="footnote" color="textSecondary" style={styles.helper}>
          {helperText}
        </ThemedText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: Spacing.one + 2,
  },
  label: {
    fontWeight: '600',
    paddingHorizontal: Spacing.half,
  },
  field: {
    minHeight: TouchTarget.min + 6,
    borderRadius: Radii.md,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.four,
    gap: Spacing.two,
    overflow: 'hidden',
  },
  multilineField: {
    minHeight: 100,
    alignItems: 'flex-start',
    paddingVertical: Spacing.three,
  },
  prefix: {
    fontWeight: '500',
  },
  input: {
    flex: 1,
    minHeight: TouchTarget.min,
    paddingVertical: Spacing.two,
  },
  multilineInput: {
    textAlignVertical: 'top',
    minHeight: 76,
    paddingVertical: 0,
  },
  clearButton: {
    minWidth: TouchTarget.min - 8,
    minHeight: TouchTarget.min,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -Spacing.one,
  },
  feedbackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one + 2,
    paddingHorizontal: Spacing.half,
  },
  feedbackText: {
    flex: 1,
  },
  helper: {
    paddingHorizontal: Spacing.half,
  },
});
