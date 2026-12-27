import {
  DarkTheme,
  DefaultTheme,
  Stack,
  ThemeProvider,
  router,
  useSegments,
} from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { Colors } from '@/constants/theme';
import { AuthProvider, useAuth } from '@/features/auth/auth-context';
import { ChatProvider } from '@/features/chat/chat-context';
import { PlansProvider } from '@/features/plans/plans-context';
import { PostsProvider } from '@/features/posts/posts-context';
import { useColorScheme } from '@/hooks/use-color-scheme';

SplashScreen.preventAutoHideAsync().catch(() => {});

function AuthNavigationGate() {
  const { hydrated, isAuthenticated, onboardingCompleted } = useAuth();
  const segments = useSegments();

  useEffect(() => {
    if (!hydrated) return;

    const topSegment = segments[0];
    const inAuth = topSegment === '(auth)';
    const inAuthCallback = topSegment === 'auth';
    const inOnboarding = topSegment === '(onboarding)';

    if (!isAuthenticated) {
      if (!inAuth && !inAuthCallback) {
        router.replace('/(auth)/welcome');
      }
      return;
    }

    if (!onboardingCompleted) {
      if (!inOnboarding) {
        router.replace('/(onboarding)/setup-profile');
      }
      return;
    }

    if (inAuth || inAuthCallback || inOnboarding) {
      router.replace('/(tabs)');
    }
  }, [hydrated, isAuthenticated, onboardingCompleted, segments]);

  useEffect(() => {
    if (hydrated) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [hydrated]);

  const isDark = useColorScheme() === 'dark';
  const palette = Colors[isDark ? 'dark' : 'light'];

  if (!hydrated) {
    return null;
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: palette.background },
      }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="(auth)" />
      <Stack.Screen name="auth/callback" />
      <Stack.Screen name="(onboarding)" />
      <Stack.Screen
        name="create"
        options={{
          presentation: 'formSheet',
          sheetAllowedDetents: [0.68, 0.92],
          sheetGrabberVisible: true,
          sheetCornerRadius: 28,
          headerShown: true,
          title: 'Create',
          headerShadowVisible: false,
          headerStyle: { backgroundColor: palette.background },
          headerTintColor: palette.text,
        }}
      />
      <Stack.Screen
        name="report"
        options={{
          presentation: 'formSheet',
          sheetAllowedDetents: [0.75, 0.95],
          sheetGrabberVisible: true,
          sheetCornerRadius: 28,
          headerShown: true,
          title: 'Report',
          headerShadowVisible: false,
          headerStyle: { backgroundColor: palette.background },
          headerTintColor: palette.text,
        }}
      />
      <Stack.Screen name="hangouts/new" />
      <Stack.Screen name="trips/new" />
      <Stack.Screen name="posts/new" />
      <Stack.Screen name="search" />
      <Stack.Screen name="plans/[id]" />
      <Stack.Screen name="plans/[id]/manage" />
      <Stack.Screen name="chats/[groupId]" />
      <Stack.Screen name="notifications" />
      <Stack.Screen name="users/[id]" />
      <Stack.Screen name="settings" />
    </Stack>
  );
}

export default function RootLayout() {
  const scheme = useColorScheme();
  const isDark = scheme === 'dark';
  const palette = Colors[isDark ? 'dark' : 'light'];

  const navigationTheme = {
    ...(isDark ? DarkTheme : DefaultTheme),
    colors: {
      ...(isDark ? DarkTheme.colors : DefaultTheme.colors),
      primary: palette.tint,
      background: palette.background,
      card: palette.surfaceElevated,
      text: palette.text,
      border: palette.border,
      notification: palette.danger,
    },
  };

  return (
    <ThemeProvider value={navigationTheme}>
      <AuthProvider>
        <PlansProvider>
          <ChatProvider>
            <PostsProvider>
              <StatusBar style={isDark ? 'light' : 'dark'} />
              <AuthNavigationGate />
            </PostsProvider>
          </ChatProvider>
        </PlansProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
