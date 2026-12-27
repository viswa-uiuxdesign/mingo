import { citySelectionSchema } from '@mingo/shared';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { AppIcon, PillButton, TextField } from '@/components/ui';
import { Radii, Spacing, TouchTarget } from '@/constants/theme';
import { useAuth } from '@/features/auth/auth-context';
import { POPULAR_CITIES, type CityOption } from '@/features/onboarding/cities';
import { useTheme } from '@/hooks/use-theme';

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

export default function CitySettingsScreen() {
  const theme = useTheme();
  const { draft, updateCitySelection } = useAuth();

  const [query, setQuery] = useState(draft.city ?? '');
  const [selected, setSelected] = useState<CityOption | null>(null);
  const [detecting, setDetecting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return POPULAR_CITIES;
    return POPULAR_CITIES.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.country.toLowerCase().includes(q) ||
        c.region.toLowerCase().includes(q)
    );
  }, [query]);

  const handleDetect = async () => {
    setError(null);
    setDetecting(true);
    try {
      const { status } = await withTimeout(
        Location.requestForegroundPermissionsAsync(),
        4000
      );
      if (status !== Location.PermissionStatus.GRANTED) {
        setError('Location permission is off. Select or type your city manually.');
        return;
      }
      const pos = await withTimeout(
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
        5000
      );
      const places = await withTimeout(
        Location.reverseGeocodeAsync({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        }),
        4000
      );
      const cityName = places[0]?.city || places[0]?.subregion || places[0]?.region;
      if (cityName) {
        setQuery(cityName);
        setSelected({
          name: cityName,
          region: places[0]?.region ?? '',
          country: places[0]?.country ?? '',
          lat: Math.round(pos.coords.latitude * 100) / 100,
          lng: Math.round(pos.coords.longitude * 100) / 100,
        });
      } else {
        setError('Could not detect city name. Pick or type it manually.');
      }
    } catch {
      setError('Location lookup unavailable right now. Pick or type your city manually.');
    } finally {
      setDetecting(false);
    }
  };

  const handleSave = async () => {
    setError(null);
    const cityName = selected?.name ?? query.trim();
    const parsed = citySelectionSchema.safeParse({
      city: cityName,
      city_lat: selected?.lat ?? null,
      city_lng: selected?.lng ?? null,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Enter a valid city.');
      return;
    }

    setSaving(true);
    const res = await updateCitySelection({
      city: parsed.data.city,
      cityLat: parsed.data.city_lat ?? null,
      cityLng: parsed.data.city_lng ?? null,
    });
    setSaving(false);

    if (!res.ok) {
      setError(res.error ?? 'Could not save city.');
      return;
    }
    router.back();
  };

  return (
    <SafeAreaView
      edges={['bottom', 'left', 'right']}
      style={[styles.safe, { backgroundColor: theme.background }]}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <ThemedText variant="subhead" color="textSecondary">
          Only your city area is used for discovery. No background tracking, and exact
          location is never shown to others.
        </ThemedText>

        <TextField
          label="City"
          value={query}
          onChangeText={(text) => {
            setQuery(text);
            setSelected(null);
            if (error) setError(null);
          }}
          onClear={() => {
            setQuery('');
            setSelected(null);
          }}
          placeholder="Type any city worldwide"
          error={error}
        />

        <PillButton
          label="Use current city"
          variant="outline"
          loading={detecting}
          onPress={handleDetect}
          fullWidth
        />

        <View style={styles.list}>
          {filtered.map((city) => {
            const isSelected =
              selected?.name === city.name ||
              query.trim().toLowerCase() === city.name.toLowerCase();
            return (
              <Pressable
                key={`${city.name}-${city.country}`}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                onPress={() => {
                  setSelected(city);
                  setQuery(city.name);
                  setError(null);
                }}
                style={[styles.row, { borderBottomColor: theme.separator }]}>
                <View style={styles.flex}>
                  <ThemedText variant="body">{city.name}</ThemedText>
                  <ThemedText variant="caption1" color="textSecondary">
                    {city.region}, {city.country}
                  </ThemedText>
                </View>
                {isSelected ? (
                  <AppIcon name="checkmark.circle.fill" size={20} tintColor={theme.text} />
                ) : null}
              </Pressable>
            );
          })}
        </View>
      </ScrollView>

      <View style={[styles.footer, { borderTopColor: theme.separator }]}>
        <PillButton label="Save city" fullWidth loading={saving} onPress={handleSave} />
      </View>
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
    padding: Spacing.six,
    gap: Spacing.four,
  },
  list: {
    borderRadius: Radii.md,
  },
  row: {
    minHeight: TouchTarget.min + 12,
    paddingVertical: Spacing.three,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  footer: {
    paddingHorizontal: Spacing.six,
    paddingVertical: Spacing.four,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
