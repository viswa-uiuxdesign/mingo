import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { AppIcon, Avatar, SurfaceCard, type AppIconName } from '@/components/ui';
import { BottomTabInset, Radii, Spacing, TouchTarget } from '@/constants/theme';
import { formatAuthMethodLabel, useAuth } from '@/features/auth/auth-context';
import { useChat } from '@/features/chat/chat-context';
import { useTheme } from '@/hooks/use-theme';

interface SettingsRow {
  icon: AppIconName;
  title: string;
  subtitle?: string;
  destructive?: boolean;
  onPress: () => void;
}

/**
 * Profile screen matched closely to Airbnb Reference Screenshot 1 (#4):
 * - "Profile" header + notification bell icon (with unread badge dot)
 * - Avatar + name + "Show profile" row + chevron + hairline divider
 * - Elevated white "Plan with MinGo" card with matte 3D diorama illustration on right
 * - Flat "Settings" list with thin-stroke Lucide outline icons & hairline dividers
 */
export default function ProfileScreen() {
  const theme = useTheme();
  const { userId, draft, blockedIds, authMethod, contactLabel, signOut } = useAuth();
  const { unreadCount } = useChat();

  const openOwnProfile = () => {
    router.push({
      pathname: '/users/[id]',
      params: { id: userId ?? 'preview-user' },
    });
  };

  const settingsRows: SettingsRow[] = [
    {
      icon: 'person.crop.circle',
      title: 'Personal information',
      subtitle: contactLabel
        ? `${formatAuthMethodLabel(authMethod)} · ${contactLabel}`
        : undefined,
      onPress: () => router.push('/settings/account'),
    },
    {
      icon: 'pencil',
      title: 'Edit profile',
      subtitle: draft.username ? `@${draft.username}` : 'Update photo, bio & interests',
      onPress: () => router.push('/settings/edit-profile'),
    },
    {
      icon: 'location',
      title: 'City & discovery',
      subtitle: draft.city ?? 'Set your city',
      onPress: () => router.push('/settings/city'),
    },
    {
      icon: 'bell',
      title: 'Notifications',
      subtitle: unreadCount > 0 ? `${unreadCount} unread` : undefined,
      onPress: () => router.push('/notifications'),
    },
    {
      icon: 'shield',
      title: 'Login & security',
      onPress: () => router.push('/settings/account'),
    },
    {
      icon: 'hand.raised',
      title: 'Privacy & blocked users',
      subtitle:
        blockedIds.length > 0
          ? `${blockedIds.length} blocked`
          : undefined,
      onPress: () => router.push('/settings/blocked'),
    },
    {
      icon: 'questionmark.circle',
      title: 'Help & support',
      onPress: () => router.push('/settings/help'),
    },
    {
      icon: 'trash',
      title: 'Delete account',
      destructive: true,
      onPress: () => router.push('/settings/delete-account'),
    },
  ];

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.safe, { backgroundColor: theme.background }]}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}>
        <View style={styles.headerRow}>
          <ThemedText variant="largeTitle" accessibilityRole="header">
            Profile
          </ThemedText>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'}
            onPress={() => router.push('/notifications')}
            style={styles.bellButton}>
            <AppIcon name="bell" size={23} tintColor={theme.text} />
            {unreadCount > 0 ? (
              <View
                style={[
                  styles.unreadDot,
                  { backgroundColor: theme.accent, borderColor: theme.background },
                ]}
              />
            ) : null}
          </Pressable>
        </View>

        <View style={[styles.userRow, { borderBottomColor: theme.separator }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Show profile"
            onPress={openOwnProfile}
            style={styles.userMainTap}>
            <Avatar uri={draft.avatarUri} size={58} iconSize={26} />
            <View style={styles.userCopy}>
              <ThemedText variant="headline">{draft.name || 'MinGo member'}</ThemedText>
              <ThemedText variant="subhead" color="textSecondary">
                Show profile
              </ThemedText>
            </View>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Edit profile"
            onPress={() => router.push('/settings/edit-profile')}
            style={[styles.editChip, { borderColor: theme.borderStrong }]}>
            <ThemedText variant="caption1" style={styles.editChipText}>
              Edit
            </ThemedText>
          </Pressable>
        </View>

        {/* Elevated Airbnb-style host promo card with matte 3D miniature diorama */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Plan with MinGo"
          onPress={() => router.navigate('/create')}>
          <SurfaceCard elevated style={styles.hostCard}>
            <View style={styles.hostCopy}>
              <ThemedText variant="headline">Plan with MinGo</ThemedText>
              <ThemedText variant="footnote" color="textSecondary">
                It&apos;s easy to start hosting a hangout or trip and gather people.
              </ThemedText>
            </View>
            <View style={styles.hostIllusWrap}>
              <Image
                source={require('@/assets/images/illus_host_plan.jpg')}
                style={styles.hostIllus}
                contentFit="cover"
              />
            </View>
          </SurfaceCard>
        </Pressable>

        <View style={styles.section}>
          <ThemedText variant="title3" style={styles.sectionTitle}>
            Settings
          </ThemedText>
          <View>
            {settingsRows.map((row) => (
              <Pressable
                key={row.title}
                accessibilityRole="button"
                accessibilityLabel={row.title}
                onPress={row.onPress}
                style={[styles.settingsRow, { borderBottomColor: theme.separator }]}>
                <AppIcon
                  name={row.icon}
                  size={21}
                  tintColor={row.destructive ? theme.danger : theme.text}
                />
                <View style={styles.rowText}>
                  <ThemedText
                    variant="callout"
                    color={row.destructive ? 'danger' : 'text'}>
                    {row.title}
                  </ThemedText>
                  {row.subtitle ? (
                    <ThemedText variant="caption1" color="textSecondary">
                      {row.subtitle}
                    </ThemedText>
                  ) : null}
                </View>
                <AppIcon name="chevron.right" size={16} tintColor={theme.text} />
              </Pressable>
            ))}
          </View>
        </View>

        <View style={styles.footerActions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Log out"
            onPress={signOut}
            style={styles.logoutLink}>
            <ThemedText variant="body" style={styles.underline}>
              Log out
            </ThemedText>
          </Pressable>
          <ThemedText variant="caption1" color="textSecondary">
            Appearance follows your device light or dark mode automatically.
          </ThemedText>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  content: {
    paddingHorizontal: Spacing.six,
    paddingTop: Spacing.three,
    paddingBottom: BottomTabInset + Spacing.six,
    gap: Spacing.five,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  bellButton: {
    width: TouchTarget.min,
    height: TouchTarget.min,
    alignItems: 'flex-end',
    justifyContent: 'center',
    position: 'relative',
  },
  unreadDot: {
    position: 'absolute',
    top: 8,
    right: 0,
    width: 9,
    height: 9,
    borderRadius: Radii.pill,
    borderWidth: 1.5,
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingBottom: Spacing.five,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  userMainTap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.four,
  },
  editChip: {
    minHeight: 36,
    paddingHorizontal: Spacing.four,
    borderRadius: Radii.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editChipText: {
    fontWeight: '600',
  },
  userCopy: {
    flex: 1,
    gap: 2,
  },
  hostCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.four,
    padding: Spacing.five,
  },
  hostCopy: {
    flex: 1,
    gap: Spacing.one,
  },
  hostIllusWrap: {
    width: 72,
    height: 72,
    borderRadius: Radii.md,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
  },
  hostIllus: {
    width: '100%',
    height: '100%',
  },
  section: {
    gap: Spacing.two,
  },
  sectionTitle: {
    marginBottom: Spacing.one,
  },
  settingsRow: {
    minHeight: TouchTarget.min + 14,
    paddingVertical: Spacing.three,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.four,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowText: {
    flex: 1,
    gap: 2,
  },
  footerActions: {
    gap: Spacing.two,
    paddingTop: Spacing.one,
  },
  logoutLink: {
    minHeight: TouchTarget.min,
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  underline: {
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
});
