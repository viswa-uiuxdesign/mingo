import {
  TabList,
  TabSlot,
  TabTrigger,
  Tabs,
  type TabTriggerSlotProps,
} from 'expo-router/ui';
import type { ComponentProps } from 'react';
import { Platform, Pressable, StyleSheet, View, type ViewStyle } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { AppIcon, type AppIconName } from '@/components/ui/app-icon';
import { Spacing, TouchTarget } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

interface WebTabItem {
  name: string;
  href: '/' | '/community' | '/plans' | '/profile';
  label: string;
  icon: AppIconName;
  selectedIcon: AppIconName;
}

const TABS: WebTabItem[] = [
  {
    name: 'index',
    href: '/',
    label: 'Explore',
    icon: 'magnifyingglass',
    selectedIcon: 'magnifyingglass',
  },
  {
    name: 'community',
    href: '/community',
    label: 'Community',
    icon: 'person.2',
    selectedIcon: 'person.2.fill',
  },
  {
    name: 'plans',
    href: '/plans',
    label: 'My Plans',
    icon: 'calendar',
    selectedIcon: 'calendar',
  },
  {
    name: 'profile',
    href: '/profile',
    label: 'Profile',
    icon: 'person.crop.circle',
    selectedIcon: 'person.fill',
  },
];

type WebTabButtonProps = Omit<TabTriggerSlotProps, 'ref'> &
  Pick<ComponentProps<typeof Pressable>, 'ref'> & {
    item: WebTabItem;
  };

function WebTabButton({ item, isFocused, ...rest }: WebTabButtonProps) {
  const theme = useTheme();
  const activeColor = theme.tint;
  const color = isFocused ? activeColor : theme.textSecondary;

  return (
    <Pressable
      {...rest}
      accessibilityRole="tab"
      accessibilityState={{ selected: Boolean(isFocused) }}
      accessibilityLabel={item.label}
      style={({ pressed }) => [styles.tabItem, pressed && { opacity: 0.7 }]}>
      <AppIcon
        name={isFocused ? item.selectedIcon : item.icon}
        size={22}
        weight={isFocused ? 'semibold' : 'regular'}
        tintColor={color}
      />
      <ThemedText
        variant="caption2"
        color={isFocused ? 'tint' : 'textSecondary'}
        numberOfLines={1}
        style={isFocused ? styles.labelActive : undefined}>
        {item.label}
      </ThemedText>
    </Pressable>
  );
}

/**
 * Web bottom tab bar styled with frosted Liquid Glass translucency and
 * Airbnb-inspired coral-rose active state (#E00B41 / #FF4F72).
 */
export default function WebTabsLayout() {
  const theme = useTheme();

  return (
    <Tabs style={[styles.root, { backgroundColor: theme.background }]}>
      <View style={styles.slot}>
        <TabSlot style={styles.flex} />
      </View>
      <TabList
        style={[
          styles.tabBar,
          {
            backgroundColor: theme.glassTintLight,
            borderTopColor: theme.separator,
          },
          Platform.OS === 'web'
            ? ({
                backdropFilter: 'blur(22px) saturate(180%)',
                WebkitBackdropFilter: 'blur(22px) saturate(180%)',
              } as unknown as ViewStyle)
            : undefined,
        ]}>
        {TABS.map((item) => (
          <TabTrigger key={item.name} name={item.name} href={item.href} asChild>
            <WebTabButton item={item} />
          </TabTrigger>
        ))}
      </TabList>
    </Tabs>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    flexDirection: 'column',
  },
  slot: {
    flex: 1,
    overflow: 'hidden',
  },
  flex: {
    flex: 1,
  },
  tabBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.one,
    minHeight: TouchTarget.min + 18,
  },
  tabItem: {
    flex: 1,
    minHeight: TouchTarget.min,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  labelActive: {
    fontWeight: '600',
  },
});
