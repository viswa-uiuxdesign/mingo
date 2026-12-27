import { NOTIFICATION_CATEGORIES, type NotificationCategory } from '@mingo/shared';
import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import {
  AppIcon,
  FilterChip,
  StateView,
  type AppIconName,
} from '@/components/ui';
import { Radii, Spacing, TouchTarget } from '@/constants/theme';
import { useChat } from '@/features/chat/chat-context';
import { formatShortTime, type AppNotificationItem } from '@/features/chat/chat-service';
import { useTheme } from '@/hooks/use-theme';

const CAT_LABELS: Record<NotificationCategory, string> = {
  all: 'All',
  social: 'Social',
  plans: 'Plans',
  invites: 'Invites',
};

function iconForNotification(type: AppNotificationItem['type']): AppIconName {
  if (type === 'new_follower') return 'person.fill';
  if (type === 'post_like') return 'heart.fill';
  if (type === 'plan_invite') return 'envelope';
  if (type === 'new_plan_in_group') return 'bubble.left.and.bubble.right';
  if (type === 'plan_cancelled') return 'exclamationmark.triangle.fill';
  return 'calendar';
}

/**
 * Categorized Notifications inbox (NTF-1 .. NTF-3):
 * - All / Social / Plans / Invites filter chips
 * - Unread indicator dot paired with bold title (never color alone)
 * - Tap marks read and routes straight to plan, group chat, or profile
 * - Quick Mark all read + link to /settings/notifications preferences
 */
export default function NotificationsScreen() {
  const theme = useTheme();
  const {
    notifications,
    unreadCount,
    markNotificationRead,
    markAllNotificationsRead,
    refreshNotifications,
  } = useChat();
  const [category, setCategory] = useState<NotificationCategory>('all');
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshNotifications();
    } finally {
      setRefreshing(false);
    }
  };

  const visible = notifications.filter(
    (n) => category === 'all' || n.category === category
  );

  const handleOpen = async (item: AppNotificationItem) => {
    await markNotificationRead(item.id);
    if (item.targetType === 'plan' && item.targetId) {
      router.push({ pathname: '/plans/[id]', params: { id: item.targetId } });
    } else if (item.targetType === 'group' && item.targetId) {
      router.push({ pathname: '/chats/[groupId]', params: { groupId: item.targetId } });
    } else if (item.targetType === 'user' && item.targetId) {
      router.push({ pathname: '/users/[id]', params: { id: item.targetId } });
    }
  };

  return (
    <SafeAreaView
      edges={['bottom', 'left', 'right']}
      style={[styles.safe, { backgroundColor: theme.background }]}>
      <Stack.Screen
        options={{
          headerShown: true,
          title: 'Notifications',
          headerShadowVisible: true,
          headerStyle: { backgroundColor: theme.background },
          headerTintColor: theme.text,
          headerBackButtonDisplayMode: 'minimal',
          headerRight: () => (
            <View style={styles.headerActions}>
              {unreadCount > 0 ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Mark all read"
                  onPress={markAllNotificationsRead}
                  style={styles.headerIconBtn}>
                  <AppIcon name="check.double" size={19} tintColor={theme.text} />
                </Pressable>
              ) : null}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Notification preferences"
                onPress={() => router.push('/settings/notifications')}
                style={styles.headerIconBtn}>
                <AppIcon name="gearshape" size={19} tintColor={theme.text} />
              </Pressable>
            </View>
          ),
        }}
      />

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={theme.text}
          />
        }>
        <View style={styles.chipRow}>
          {NOTIFICATION_CATEGORIES.map((cat) => (
            <FilterChip
              key={cat}
              label={CAT_LABELS[cat]}
              selected={category === cat}
              onPress={() => setCategory(cat)}
            />
          ))}
        </View>

        {visible.length === 0 ? (
          <StateView
            kind="empty"
            title="You're all caught up"
            description="New followers, join requests, invites, and plan updates will show up here."
          />
        ) : (
          <View style={[styles.list, { borderTopColor: theme.separator }]}>
            {visible.map((item) => {
              const unread = !item.readAt;
              return (
                <Pressable
                  key={item.id}
                  accessibilityRole="button"
                  onPress={() => handleOpen(item)}
                  style={[
                    styles.row,
                    {
                      borderBottomColor: theme.separator,
                      backgroundColor: unread ? theme.surface : 'transparent',
                    },
                  ]}>
                  <View
                    style={[
                      styles.iconWrap,
                      { backgroundColor: unread ? theme.background : theme.surfaceMuted },
                    ]}>
                    <AppIcon
                      name={iconForNotification(item.type)}
                      size={18}
                      tintColor={item.type === 'plan_cancelled' ? theme.danger : theme.text}
                    />
                  </View>
                  <View style={styles.flex}>
                    <View style={styles.titleLine}>
                      <ThemedText
                        variant="subhead"
                        style={unread ? styles.bold : undefined}
                        numberOfLines={1}>
                        {item.title}
                      </ThemedText>
                      <ThemedText variant="caption2" color="textSecondary">
                        {formatShortTime(item.createdAt)}
                      </ThemedText>
                    </View>
                    {item.body ? (
                      <ThemedText variant="footnote" color="textSecondary">
                        {item.body}
                      </ThemedText>
                    ) : null}
                  </View>
                  {unread ? (
                    <View style={[styles.dot, { backgroundColor: theme.accent }]} />
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  flex: {
    flex: 1,
    gap: 2,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  headerIconBtn: {
    width: TouchTarget.min - 4,
    height: TouchTarget.min - 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    paddingVertical: Spacing.four,
    gap: Spacing.four,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
    paddingHorizontal: Spacing.six,
  },
  list: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.six,
    paddingVertical: Spacing.four,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  bold: {
    fontWeight: '600',
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: Radii.pill,
  },
});
