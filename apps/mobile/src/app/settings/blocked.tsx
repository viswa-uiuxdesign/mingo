import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { Avatar, Banner, PillButton, StateView } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useAuth } from '@/features/auth/auth-context';
import { fetchBlockedProfiles } from '@/features/profile/profile-service';
import { useTheme } from '@/hooks/use-theme';

interface BlockedProfileRow {
  id: string;
  name: string;
  username: string;
  avatarUrl: string | null;
}

/**
 * Blocked users management screen (PRF-4).
 * Uses `blockedIds` from AuthContext and supports one-tap Unblock.
 */
export default function BlockedUsersScreen() {
  const theme = useTheme();
  const { blockedIds, unblockUser } = useAuth();

  const [profiles, setProfiles] = useState<BlockedProfileRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);

    fetchBlockedProfiles(blockedIds)
      .then((rows) => {
        if (active) setProfiles(rows);
      })
      .catch(() => {
        if (active) setProfiles([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [blockedIds]);

  const handleUnblock = async (id: string) => {
    if (busyId) return;
    setBusyId(id);
    const res = await unblockUser(id);
    setBusyId(null);
    if (!res.ok) {
      Alert.alert('Unable to unblock', res.error ?? 'Please try again.');
    }
  };

  return (
    <SafeAreaView
      edges={['bottom', 'left', 'right']}
      style={[styles.safe, { backgroundColor: theme.background }]}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}>
        <ThemedText variant="subhead" color="textSecondary">
          Blocked users cannot see your profile, posts, or plans, and you will not
          see theirs in Explore or Community.
        </ThemedText>

        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={theme.accent} />
          </View>
        ) : profiles.length === 0 ? (
          <StateView
            kind="empty"
            title="No blocked users"
            description="When you block someone from their profile, they will appear here so you can unblock them anytime."
          />
        ) : (
          <View style={[styles.list, { borderTopColor: theme.separator }]}>
            {profiles.map((person) => (
              <View
                key={person.id}
                style={[styles.row, { borderBottomColor: theme.separator }]}>
                <Avatar uri={person.avatarUrl} size={44} />
                <View style={styles.copy}>
                  <ThemedText variant="headline">{person.name}</ThemedText>
                  <ThemedText variant="caption1" color="textSecondary">
                    @{person.username}
                  </ThemedText>
                </View>
                <PillButton
                  label="Unblock"
                  variant="outline"
                  pill
                  loading={busyId === person.id}
                  onPress={() => handleUnblock(person.id)}
                />
              </View>
            ))}
          </View>
        )}

        <Banner
          tone="info"
          icon="shield"
          message="Blocking hides someone immediately. To alert moderators, tap the flag icon on their profile, post, plan, or message."
        />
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
    gap: Spacing.five,
  },
  center: {
    paddingVertical: Spacing.eight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.three,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  copy: {
    flex: 1,
    gap: 2,
  },
});
