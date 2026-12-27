import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Spacing, TouchTarget } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { ThemedText } from '../themed-text';

export interface UnderlineTabItem<T extends string = string> {
  id: T;
  label: string;
  count?: number;
}

export interface UnderlineTabsProps<T extends string = string> {
  items: UnderlineTabItem<T>[];
  selectedId: T;
  onSelect: (id: T) => void;
  scrollable?: boolean;
  spread?: boolean;
  padded?: boolean;
}

/**
 * Consistent Airbnb-style underline tab bar across My Plans, Search,
 * Public Profile, and Trip Workspace screens.
 */
export function UnderlineTabs<T extends string>({
  items,
  selectedId,
  onSelect,
  scrollable = false,
  spread = false,
  padded = false,
}: UnderlineTabsProps<T>) {
  const theme = useTheme();

  const renderTab = (item: UnderlineTabItem<T>) => {
    const active = item.id === selectedId;
    const label =
      typeof item.count === 'number' && item.count > 0
        ? `${item.label} (${item.count})`
        : item.label;

    return (
      <Pressable
        key={item.id}
        accessibilityRole="tab"
        accessibilityState={{ selected: active }}
        accessibilityLabel={label}
        onPress={() => onSelect(item.id)}
        style={[
          styles.tabItem,
          {
            borderBottomColor: active ? theme.text : 'transparent',
          },
        ]}>
        <ThemedText
          variant="subhead"
          color={active ? 'text' : 'textSecondary'}
          numberOfLines={1}
          style={active ? styles.activeLabel : undefined}>
          {label}
        </ThemedText>
      </Pressable>
    );
  };

  if (scrollable) {
    return (
      <View style={[styles.borderWrap, { borderBottomColor: theme.separator }]}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={[
            styles.scrollContent,
            padded && styles.padded,
          ]}>
          {items.map(renderTab)}
        </ScrollView>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.row,
        spread && styles.spread,
        padded && styles.padded,
        { borderBottomColor: theme.separator },
      ]}>
      {items.map(renderTab)}
    </View>
  );
}

const styles = StyleSheet.create({
  borderWrap: {
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  scrollContent: {
    flexDirection: 'row',
    gap: Spacing.five,
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.six,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  spread: {
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  padded: {
    paddingHorizontal: Spacing.five,
  },
  tabItem: {
    minHeight: TouchTarget.min,
    justifyContent: 'center',
    paddingBottom: Spacing.two,
    borderBottomWidth: 2,
  },
  activeLabel: {
    fontWeight: '600',
  },
});
