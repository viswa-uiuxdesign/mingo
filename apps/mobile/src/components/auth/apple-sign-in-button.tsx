import * as AppleAuthentication from 'expo-apple-authentication';
import { Platform, StyleSheet, useColorScheme } from 'react-native';

import { Radii, TouchTarget } from '@/constants/theme';

export interface AppleSignInButtonProps {
  onPress: () => void;
  disabled?: boolean;
}

/**
 * Official Sign in with Apple button — iOS ONLY per owner decision.
 * Uses ASAuthorizationAppleIDButton via expo-apple-authentication, with
 * 10px rounded corners matching the Airbnb-style auth controls.
 */
export function AppleSignInButton({ onPress, disabled }: AppleSignInButtonProps) {
  const scheme = useColorScheme();
  if (Platform.OS !== 'ios') {
    return null;
  }

  return (
    <AppleAuthentication.AppleAuthenticationButton
      buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
      buttonStyle={
        scheme === 'dark'
          ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE
          : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK
      }
      cornerRadius={Radii.sm + 2}
      style={[styles.button, disabled && styles.disabled]}
      onPress={onPress}
    />
  );
}

const styles = StyleSheet.create({
  button: {
    width: '100%',
    height: TouchTarget.min + 6,
  },
  disabled: {
    opacity: 0.55,
  },
});
