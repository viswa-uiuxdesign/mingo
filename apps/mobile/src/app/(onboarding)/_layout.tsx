import { Stack } from 'expo-router';
import { useColorScheme } from 'react-native';

import { Colors } from '@/constants/theme';

export default function OnboardingLayout() {
  const isDark = useColorScheme() === 'dark';
  const palette = Colors[isDark ? 'dark' : 'light'];

  return (
    <Stack
      screenOptions={{
        headerShadowVisible: false,
        headerStyle: { backgroundColor: palette.background },
        headerTintColor: palette.text,
        contentStyle: { backgroundColor: palette.background },
        headerBackButtonDisplayMode: 'minimal',
      }}>
      <Stack.Screen name="setup-profile" options={{ title: '', headerBackVisible: false }} />
      <Stack.Screen name="interests" options={{ title: '' }} />
      <Stack.Screen name="location" options={{ title: '' }} />
      <Stack.Screen name="suggested" options={{ title: '' }} />
      <Stack.Screen name="success" options={{ headerShown: false }} />
    </Stack>
  );
}
