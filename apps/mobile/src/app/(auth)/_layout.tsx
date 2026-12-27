import { Stack } from 'expo-router';
import { useColorScheme } from 'react-native';

import { Colors } from '@/constants/theme';

export default function AuthLayout() {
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
      <Stack.Screen name="welcome" options={{ headerShown: false }} />
      <Stack.Screen
        name="sign-in"
        options={{
          title: 'Log in or sign up',
          headerTitleAlign: 'center',
          headerShadowVisible: true,
        }}
      />
      <Stack.Screen
        name="verify-code"
        options={{
          title: 'Confirm account',
          headerTitleAlign: 'center',
          headerShadowVisible: true,
        }}
      />
    </Stack>
  );
}
