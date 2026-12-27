import { citySelectionSchema } from '@mingo/shared';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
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
import {
  AppIcon,
  PillButton,
  StepProgress,
  SurfaceCard,
  TextField,
} from '@/components/ui';
import { Radii, Spacing, TouchTarget } from '@/constants/theme';
import { useAuth } from '@/features/auth/auth-context';
import { POPULAR_CITIES, type CityOption } from '@/features/onboarding/cities';
import { useTheme } from '@/hooks/use-theme';

type LocationStepPhase = 'explain' | 'granted' | 'manual';

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

/**
 * Onboarding Location step strictly following Apple HIG (Privacy):
 * - Pre-alert screen has ONLY ONE button titled "Continue" (never "Allow" and
 *   no Skip/Cancel button) so users always make their choice in the OS alert.
 * - If permission is denied, unavailable, or times out, switches immediately to
 *   manual city selection so the user can pick any city and continue (ONB-5).
 */
export default function OnboardingLocationScreen() {
  const theme = useTheme();
  const { draft, updateDraft } = useAuth();

  const [phase, setPhase] = useState<LocationStepPhase>(
    draft.city ? 'manual' : 'explain'
  );
  const [requesting, setRequesting] = useState(false);
  const [detectedCity, setDetectedCity] = useState<string | null>(draft.city);
  const [detectedCoords, setDetectedCoords] = useState<{
    lat: number;
    lng: number;
  } | null>(
    draft.cityLat !== null && draft.cityLng !== null
      ? { lat: draft.cityLat, lng: draft.cityLng }
      : null
  );
  const [manualQuery, setManualQuery] = useState(draft.city ?? '');
  const [selectedCity, setSelectedCity] = useState<CityOption | null>(null);
  const [error, setError] = useState<string | null>(null);

  const filteredCities = useMemo(() => {
    const q = manualQuery.trim().toLowerCase();
    if (!q) return POPULAR_CITIES;
    return POPULAR_CITIES.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.country.toLowerCase().includes(q) ||
        c.region.toLowerCase().includes(q)
    );
  }, [manualQuery]);

  const handleRequestPermission = async () => {
    setError(null);
    setRequesting(true);

    try {
      const { status } = await withTimeout(
        Location.requestForegroundPermissionsAsync(),
        4000
      );
      if (status !== Location.PermissionStatus.GRANTED) {
        setPhase('manual');
        return;
      }

      const position = await withTimeout(
        Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        }),
        5000
      );

      let cityName = '';
      try {
        const places = await withTimeout(
          Location.reverseGeocodeAsync({
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          }),
          4000
        );
        const first = places[0];
        cityName = first?.city || first?.subregion || first?.region || '';
      } catch {
        cityName = '';
      }

      // Store coarse coordinates rounded to ~1 km for privacy
      const coarseLat = Math.round(position.coords.latitude * 100) / 100;
      const coarseLng = Math.round(position.coords.longitude * 100) / 100;

      setDetectedCoords({ lat: coarseLat, lng: coarseLng });

      if (cityName) {
        setDetectedCity(cityName);
        setPhase('granted');
      } else {
        setPhase('manual');
      }
    } catch {
      setPhase('manual');
    } finally {
      setRequesting(false);
    }
  };

  const handleConfirmGranted = () => {
    if (!detectedCity) {
      setPhase('manual');
      return;
    }

    updateDraft({
      city: detectedCity,
      cityLat: detectedCoords?.lat ?? null,
      cityLng: detectedCoords?.lng ?? null,
    });
    router.push('/(onboarding)/suggested');
  };

  const handleConfirmManual = () => {
    setError(null);
    const cityName = selectedCity?.name ?? manualQuery.trim();
    const parsed = citySelectionSchema.safeParse({
      city: cityName,
      city_lat: selectedCity?.lat ?? null,
      city_lng: selectedCity?.lng ?? null,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Choose or enter a city to continue.');
      return;
    }

    updateDraft({
      city: parsed.data.city,
      cityLat: parsed.data.city_lat ?? null,
      cityLng: parsed.data.city_lng ?? null,
    });
    router.push('/(onboarding)/suggested');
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
          <StepProgress current={3} total={4} />

          {phase === 'explain' ? (
            <>
              <View style={[styles.heroIcon, { backgroundColor: theme.surface }]}>
                <AppIcon name="location.fill" size={28} tintColor={theme.text} />
              </View>
              <View style={styles.header}>
                <ThemedText variant="largeTitle" accessibilityRole="header">
                  Find plans near you
                </ThemedText>
                <ThemedText variant="body" color="textSecondary">
                  Next, your device will ask to share your location while using MinGo so
                  we can show nearby hangouts and trips.
                </ThemedText>
              </View>

              <SurfaceCard>
                <ThemedText variant="headline">Privacy first</ThemedText>
                <ThemedText variant="subhead" color="textSecondary">
                  Only your city area is used for discovery. There is no background
                  tracking, and your exact location is never shown to others.
                </ThemedText>
              </SurfaceCard>
            </>
          ) : null}

          {phase === 'granted' ? (
            <>
              <View style={[styles.heroIcon, { backgroundColor: theme.successSurface }]}>
                <AppIcon
                  name="checkmark.circle.fill"
                  size={28}
                  tintColor={theme.success}
                />
              </View>
              <View style={styles.header}>
                <ThemedText variant="largeTitle" accessibilityRole="header">
                  You are set for {detectedCity}
                </ThemedText>
                <ThemedText variant="subhead" color="textSecondary">
                  You can switch cities anytime from your profile settings.
                </ThemedText>
              </View>
              <PillButton
                label="Choose a different city"
                variant="secondary"
                onPress={() => {
                  setManualQuery(detectedCity ?? '');
                  setPhase('manual');
                }}
              />
            </>
          ) : null}

          {phase === 'manual' ? (
            <>
              <View style={styles.header}>
                <ThemedText variant="largeTitle" accessibilityRole="header">
                  Pick your city
                </ThemedText>
                <ThemedText variant="subhead" color="textSecondary">
                  Location access is off. Choose a city below or type any city worldwide
                  to continue.
                </ThemedText>
              </View>

              <TextField
                label="City"
                value={manualQuery}
                onChangeText={(text) => {
                  setManualQuery(text);
                  setSelectedCity(null);
                  if (error) setError(null);
                }}
                onClear={() => {
                  setManualQuery('');
                  setSelectedCity(null);
                }}
                placeholder="Type any city name"
                error={error}
              />

              <View style={styles.cityList}>
                {filteredCities.map((city) => {
                  const isSelected =
                    selectedCity?.name === city.name ||
                    manualQuery.trim().toLowerCase() === city.name.toLowerCase();
                  return (
                    <Pressable
                      key={`${city.name}-${city.country}`}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isSelected }}
                      onPress={() => {
                        setSelectedCity(city);
                        setManualQuery(city.name);
                        setError(null);
                      }}
                      style={[
                        styles.cityRow,
                        {
                          backgroundColor: isSelected ? theme.surfaceMuted : theme.surface,
                          borderColor: isSelected ? theme.accent : theme.border,
                        },
                      ]}>
                      <View style={styles.flex}>
                        <ThemedText variant="headline">{city.name}</ThemedText>
                        <ThemedText variant="footnote" color="textSecondary">
                          {city.region}, {city.country}
                        </ThemedText>
                      </View>
                      {isSelected ? (
                        <AppIcon
                          name="checkmark.circle.fill"
                          size={20}
                          tintColor={theme.text}
                        />
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
            </>
          ) : null}
        </ScrollView>

        <View style={[styles.footer, { borderTopColor: theme.separator }]}>
          {phase === 'explain' ? (
            // Single Continue button per Apple HIG Privacy pre-alert rules
            <PillButton
              label="Continue"
              fullWidth
              loading={requesting}
              onPress={handleRequestPermission}
            />
          ) : phase === 'granted' ? (
            <PillButton label="Continue" fullWidth onPress={handleConfirmGranted} />
          ) : (
            <PillButton label="Use this city" fullWidth onPress={handleConfirmManual} />
          )}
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
    paddingHorizontal: Spacing.five,
    paddingTop: Spacing.two,
    paddingBottom: Spacing.six,
    gap: Spacing.four,
  },
  heroIcon: {
    width: 60,
    height: 60,
    borderRadius: Radii.lg,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.two,
  },
  header: {
    gap: Spacing.two,
  },
  cityList: {
    gap: Spacing.two,
  },
  cityRow: {
    minHeight: TouchTarget.min + 12,
    borderRadius: Radii.md,
    borderWidth: 1,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.three,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  footer: {
    paddingHorizontal: Spacing.five,
    paddingVertical: Spacing.four,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
