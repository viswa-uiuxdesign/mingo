import { useState } from 'react';
import { ScrollView, StyleSheet, Switch, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Spacing, TouchTarget } from '@/constants/theme';
import { useAuth } from '@/features/auth/auth-context';
import type { NotificationPrefsState } from '@/features/safety/safety-service';
import { useTheme } from '@/hooks/use-theme';

const ITEMS: {
  key: keyof NotificationPrefsState;
  title: string;
  description: string;
}[] = [
  {
    key: 'plans_enabled',
    title: 'Plans & updates',
    description: 'Join requests, approvals, time or meeting point changes, and cancellations.',
  },
  {
    key: 'invites_enabled',
    title: 'Invitations',
    description: 'Direct invites to private or public hangouts and trips.',
  },
  {
    key: 'chat_enabled',
    title: 'Group chat messages',
    description: 'New messages and plan cards inside your active plan groups.',
  },
  {
    key: 'social_enabled',
    title: 'Social activity',
    description: 'New followers and likes on your posts.',
  },
];

export default function NotificationsSettingsScreen() {
  const theme = useTheme();
  const { notificationPrefs, updateNotificationPrefs } = useAuth();
  const [error, setError] = useState<string | null>(null);

  const handleToggle = async (key: keyof NotificationPrefsState, value: boolean) => {
    setError(null);
    const res = await updateNotificationPrefs({
      ...notificationPrefs,
      [key]: value,
    });
    if (!res.ok) {
      setError(res.error ?? 'Could not update preference.');
    }
  };

  return (
    <SafeAreaView
      edges={['bottom', 'left', 'right']}
      style={[styles.safe, { backgroundColor: theme.background }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <ThemedText variant="subhead" color="textSecondary">
          Choose which notifications you want to receive. You can also mute any
          individual group chat.
        </ThemedText>

        <View style={[styles.list, { borderTopColor: theme.separator }]}>
          {ITEMS.map((item) => (
            <View
              key={item.key}
              style={[styles.row, { borderBottomColor: theme.separator }]}>
              <View style={styles.copy}>
                <ThemedText variant="body">{item.title}</ThemedText>
                <ThemedText variant="footnote" color="textSecondary">
                  {item.description}
                </ThemedText>
              </View>
              <Switch
                value={notificationPrefs[item.key]}
                onValueChange={(value) => handleToggle(item.key, value)}
                trackColor={{ false: theme.surfaceMuted, true: theme.text }}
                accessibilityLabel={item.title}
              />
            </View>
          ))}
        </View>

        {error ? (
          <ThemedText variant="footnote" color="danger">
            {error}
          </ThemedText>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  content: {
    padding: Spacing.six,
    gap: Spacing.four,
  },
  list: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  row: {
    minHeight: TouchTarget.min + 22,
    paddingVertical: Spacing.four,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.four,
  },
  copy: {
    flex: 1,
    gap: 2,
  },
});
