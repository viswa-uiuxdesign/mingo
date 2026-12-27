import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import {
  fetchPlaceSuggestions,
  type PlaceSuggestion,
} from '@/features/plans/plans-service';
import { useTheme } from '@/hooks/use-theme';

import { ThemedText } from '../themed-text';
import { AppIcon } from './app-icon';
import { SurfaceCard } from './surface-card';
import { TextField } from './text-field';

export interface PlaceSearchFieldProps {
  label: string;
  placeholder?: string;
  city: string;
  selectedName: string;
  selectedAddress?: string;
  onSelectPlace: (place: PlaceSuggestion) => void;
  onUseCustomPlace: (name: string) => void;
  onClearPlace: () => void;
}

/**
 * Reusable search-only public meeting point picker shared by Hangout & Trip wizards.
 * Suggestions render ONLY while actively searching with >= 2 characters.
 */
export function PlaceSearchField({
  label,
  placeholder = 'Search a public cafe, park, or landmark…',
  city,
  selectedName,
  selectedAddress,
  onSelectPlace,
  onUseCustomPlace,
  onClearPlace,
}: PlaceSearchFieldProps) {
  const theme = useTheme();
  const [query, setQuery] = useState(selectedName);
  const [isSearching, setIsSearching] = useState(false);
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);

  useEffect(() => {
    if (!isSearching && selectedName !== query) {
      setQuery(selectedName);
    }
  }, [selectedName, isSearching, query]);

  const trimmed = query.trim();
  const showResults = isSearching && trimmed.length >= 2 && trimmed !== selectedName;

  useEffect(() => {
    if (!showResults) {
      setSuggestions([]);
      setLoading(false);
      return;
    }

    let active = true;
    const timer = setTimeout(() => {
      setLoading(true);
      fetchPlaceSuggestions(trimmed, city)
        .then((res) => {
          if (active) setSuggestions(res);
        })
        .catch(() => {
          if (active) setSuggestions([]);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 240);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [showResults, trimmed, city]);

  const handleSelect = (place: PlaceSuggestion) => {
    setQuery(place.name);
    setIsSearching(false);
    setSuggestions([]);
    onSelectPlace(place);
  };

  const handleCustom = () => {
    if (trimmed.length < 2) return;
    setIsSearching(false);
    setSuggestions([]);
    onUseCustomPlace(trimmed);
  };

  const handleClear = () => {
    setQuery('');
    setIsSearching(false);
    setSuggestions([]);
    onClearPlace();
  };

  return (
    <View style={styles.wrap}>
      <TextField
        label={label}
        placeholder={placeholder}
        value={query}
        onChangeText={(text) => {
          setQuery(text);
          setIsSearching(true);
        }}
        onClear={query ? handleClear : undefined}
      />

      {selectedName && !showResults ? (
        <SurfaceCard style={styles.selectedCard}>
          <AppIcon name="location.fill" size={18} tintColor={theme.accent} />
          <View style={styles.flex}>
            <ThemedText variant="subhead" style={styles.bold} numberOfLines={1}>
              {selectedName}
            </ThemedText>
            <ThemedText variant="caption1" color="textSecondary" numberOfLines={1}>
              {selectedAddress || city}
            </ThemedText>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Clear meeting point"
            onPress={handleClear}
            style={styles.clearBtn}>
            <AppIcon name="xmark" size={16} tintColor={theme.textSecondary} />
          </Pressable>
        </SurfaceCard>
      ) : null}

      {showResults ? (
        <SurfaceCard style={styles.resultsCard}>
          {loading ? (
            <View style={styles.loadingRow}>
              <ActivityIndicator size="small" color={theme.accent} />
              <ThemedText variant="footnote" color="textSecondary">
                Searching places…
              </ThemedText>
            </View>
          ) : (
            <>
              {suggestions.map((place, idx) => (
                <Pressable
                  key={place.placeId}
                  accessibilityRole="button"
                  onPress={() => handleSelect(place)}
                  style={[
                    styles.row,
                    idx > 0 && {
                      borderTopWidth: StyleSheet.hairlineWidth,
                      borderTopColor: theme.separator,
                    },
                  ]}>
                  <AppIcon name="location" size={18} tintColor={theme.text} />
                  <View style={styles.flex}>
                    <ThemedText variant="subhead" numberOfLines={1}>
                      {place.name}
                    </ThemedText>
                    <ThemedText variant="caption1" color="textSecondary" numberOfLines={1}>
                      {place.address}
                    </ThemedText>
                  </View>
                  <AppIcon
                    name="chevron.right"
                    size={15}
                    tintColor={theme.textSecondary}
                  />
                </Pressable>
              ))}

              <Pressable
                accessibilityRole="button"
                onPress={handleCustom}
                style={[
                  styles.row,
                  suggestions.length > 0 && {
                    borderTopWidth: StyleSheet.hairlineWidth,
                    borderTopColor: theme.separator,
                  },
                ]}>
                <AppIcon name="plus" size={18} tintColor={theme.accent} />
                <View style={styles.flex}>
                  <ThemedText variant="subhead" numberOfLines={1}>
                    Use &ldquo;{trimmed}&rdquo;
                  </ThemedText>
                  <ThemedText variant="caption1" color="textSecondary">
                    Custom public meeting point
                  </ThemedText>
                </View>
              </Pressable>
            </>
          )}
        </SurfaceCard>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: Spacing.two,
  },
  flex: {
    flex: 1,
  },
  bold: {
    fontWeight: '600',
  },
  selectedCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two + 2,
    padding: Spacing.three,
  },
  clearBtn: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultsCard: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.one,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.three,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two + 2,
    paddingVertical: Spacing.two + 2,
  },
});
