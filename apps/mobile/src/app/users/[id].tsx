import { PLAN_CATEGORIES } from '@mingo/shared';
import { Image } from 'expo-image';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { AppIcon, Avatar, PillButton, StateView, SurfaceCard, UnderlineTabs } from '@/components/ui';
import { Radii, Spacing, TouchTarget } from '@/constants/theme';
import { useAuth } from '@/features/auth/auth-context';
import { formatShortTime } from '@/features/chat/chat-service';
import { usePlans } from '@/features/plans/plans-context';
import {
  formatPlanWhen,
  getConfirmedCount,
  getPlanCoverSource,
} from '@/features/plans/plans-service';
import { usePosts } from '@/features/posts/posts-context';
import { getPostImageSource } from '@/features/posts/posts-service';
import {
  fetchPublicProfile,
  type PublicProfileData,
} from '@/features/profile/profile-service';
import { useTheme } from '@/hooks/use-theme';

/**
 * Public user profile screen (SRC-3 / PRF-3 / PRF-4):
 * - Bio, counts, interests, real Public Plans & Posts tabs
 * - Follow / Following toggle
 * - Block / Unblock (hides profile details per proposed block rule)
 * - Report profile (opens /report modal sheet)
 */
export default function PublicProfileScreen() {
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { userId, draft, blockedIds, toggleFollow, blockUser, unblockUser } = useAuth();
  const { plans } = usePlans();
  const { posts } = usePosts();

  const [profile, setProfile] = useState<PublicProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'plans' | 'posts'>('plans');
  const [busy, setBusy] = useState(false);

  const isOwnProfile = Boolean(
    id && (id === userId || id === 'me' || id === 'preview-user')
  );
  const isBlocked = Boolean(!isOwnProfile && id && blockedIds.includes(id));
  const isFollowing = Boolean(!isOwnProfile && id && draft.followedIds.includes(id));

  useEffect(() => {
    if (!id) {
      setLoading(false);
      setError('Profile not found.');
      return;
    }

    let active = true;
    setLoading(true);
    setError(null);

    const buildOwnFallback = (): PublicProfileData => ({
      id: userId ?? 'preview-user',
      name: draft.name || 'MinGo member',
      username: draft.username || 'member',
      avatarUrl: draft.avatarUri,
      bio: draft.bio || null,
      city: draft.city,
      interests: draft.interests,
      followersCount: 0,
      followingCount: draft.followedIds.length,
      plansCount: 0,
      postsCount: 0,
      joinedLabel: 'Member since 2026',
    });

    const targetId = isOwnProfile && userId ? userId : id;

    fetchPublicProfile(targetId)
      .then((data) => {
        if (!active) return;
        if (data) {
          setProfile(data);
        } else if (isOwnProfile) {
          setProfile(buildOwnFallback());
        } else {
          setProfile(null);
          setError('This profile could not be found.');
        }
      })
      .catch(() => {
        if (!active) return;
        if (isOwnProfile) {
          setProfile(buildOwnFallback());
        } else {
          setError('Unable to load profile right now.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [
    id,
    isOwnProfile,
    userId,
    draft.name,
    draft.username,
    draft.avatarUri,
    draft.bio,
    draft.city,
    draft.interests,
    draft.followedIds.length,
  ]);

  const handleFollowPress = async () => {
    if (!id || busy) return;
    setBusy(true);
    const res = await toggleFollow(id);
    setBusy(false);
    if (!res.ok && res.error) {
      Alert.alert('Unable to update follow', res.error);
    }
  };

  const confirmBlock = () => {
    if (!id || !profile) return;
    const execute = async () => {
      setBusy(true);
      const res = await blockUser(id);
      setBusy(false);
      if (!res.ok) {
        Alert.alert('Unable to block', res.error ?? 'Please try again.');
      }
    };

    if (Platform.OS === 'web') {
      execute();
      return;
    }

    Alert.alert(
      `Block ${profile.name}?`,
      'You will no longer see each other’s profiles, posts, or plans, and mutual follows will be removed.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Block', style: 'destructive', onPress: execute },
      ]
    );
  };

  const handleUnblock = async () => {
    if (!id) return;
    setBusy(true);
    const res = await unblockUser(id);
    setBusy(false);
    if (!res.ok) {
      Alert.alert('Unable to unblock', res.error ?? 'Please try again.');
    }
  };

  const openReport = () => {
    if (!id) return;
    router.push({
      pathname: '/report',
      params: {
        targetType: 'user',
        targetId: id,
        targetLabel: profile ? `${profile.name} (@${profile.username})` : 'this user',
      },
    });
  };

  const interestLabel = (slug: string) =>
    PLAN_CATEGORIES.find((c) => c.id === slug)?.label ?? slug;

  return (
    <SafeAreaView
      edges={['bottom', 'left', 'right']}
      style={[styles.safe, { backgroundColor: theme.background }]}>
      <Stack.Screen
        options={{
          title: '',
          headerShown: true,
          headerShadowVisible: false,
          headerStyle: { backgroundColor: theme.background },
          headerTintColor: theme.text,
          headerBackButtonDisplayMode: 'minimal',
          headerRight: () =>
            !isOwnProfile && id ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Report profile"
                onPress={openReport}
                style={styles.headerAction}>
                <AppIcon name="flag" size={19} tintColor={theme.text} />
              </Pressable>
            ) : null,
        }}
      />

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.accent} />
        </View>
      ) : isBlocked ? (
        <View style={styles.content}>
          <StateView
            kind="empty"
            title="You blocked this user"
            description="Their profile, posts, and public plans are hidden from you."
            actionLabel="Unblock user"
            onAction={handleUnblock}
          />
        </View>
      ) : error || !profile ? (
        <View style={styles.content}>
          <StateView
            kind="error"
            title="Profile unavailable"
            description={error ?? 'This profile may have been removed.'}
            actionLabel="Go back"
            onAction={() => router.back()}
          />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}>
          {/* Elevated Airbnb-style profile summary card */}
          <SurfaceCard elevated style={styles.heroCard}>
            <Avatar
              uri={profile.avatarUrl}
              size={84}
              iconSize={38}
              style={styles.avatarGap}
            />
            <ThemedText variant="title2" style={styles.centered}>
              {profile.name}
            </ThemedText>
            <ThemedText variant="subhead" color="textSecondary" style={styles.centered}>
              @{profile.username}
              {profile.city ? ` · ${profile.city}` : ''}
            </ThemedText>
            <ThemedText variant="caption1" color="textSecondary">
              {profile.joinedLabel}
            </ThemedText>

            <View style={[styles.statsRow, { borderTopColor: theme.separator }]}>
              <View style={styles.stat}>
                <ThemedText variant="headline">
                  {profile.followersCount + (isFollowing ? 1 : 0)}
                </ThemedText>
                <ThemedText variant="caption1" color="textSecondary">
                  Followers
                </ThemedText>
              </View>
              <View style={styles.stat}>
                <ThemedText variant="headline">{profile.followingCount}</ThemedText>
                <ThemedText variant="caption1" color="textSecondary">
                  Following
                </ThemedText>
              </View>
              <View style={styles.stat}>
                <ThemedText variant="headline">{profile.plansCount}</ThemedText>
                <ThemedText variant="caption1" color="textSecondary">
                  Plans
                </ThemedText>
              </View>
            </View>
          </SurfaceCard>

          {!isOwnProfile ? (
            <View style={styles.actionsRow}>
              <PillButton
                label={isFollowing ? 'Following' : 'Follow'}
                variant={isFollowing ? 'outline' : 'primary'}
                loading={busy}
                onPress={handleFollowPress}
                style={styles.flex}
              />
              <PillButton
                label="Block"
                variant="secondary"
                onPress={confirmBlock}
              />
            </View>
          ) : (
            <PillButton
              label="Edit profile"
              variant="outline"
              fullWidth
              onPress={() => router.push('/settings/edit-profile')}
            />
          )}

          {profile.bio ? (
            <View style={styles.section}>
              <ThemedText variant="headline">About</ThemedText>
              <ThemedText variant="body" color="textSecondary">
                {profile.bio}
              </ThemedText>
            </View>
          ) : null}

          {profile.interests.length > 0 ? (
            <View style={styles.section}>
              <ThemedText variant="headline">Interests</ThemedText>
              <View style={styles.chipWrap}>
                {profile.interests.map((slug) => (
                  <View
                    key={slug}
                    style={[
                      styles.interestPill,
                      { backgroundColor: theme.surface, borderColor: theme.separator },
                    ]}>
                    <ThemedText variant="footnote">{interestLabel(slug)}</ThemedText>
                  </View>
                ))}
              </View>
            </View>
          ) : null}

          <UnderlineTabs
            selectedId={activeTab}
            onSelect={setActiveTab}
            items={[
              { id: 'plans', label: 'Public plans' },
              { id: 'posts', label: 'Posts' },
            ]}
          />

          {(() => {
            const targetIds = isOwnProfile
              ? new Set([profile.id, userId ?? '', 'preview-user', 'me'])
              : new Set([profile.id, id ?? '']);
            const profilePlans = plans.filter(
              (p) =>
                targetIds.has(p.hostId) &&
                p.status === 'published' &&
                (isOwnProfile || p.visibility === 'public')
            );
            const profilePosts = posts.filter((p) => targetIds.has(p.authorId));

            if (activeTab === 'plans') {
              return profilePlans.length > 0 ? (
                <View style={styles.listStack}>
                  {profilePlans.map((plan) => {
                    const spotsLeft = Math.max(0, plan.capacity - getConfirmedCount(plan));
                    return (
                      <Pressable
                        key={plan.id}
                        accessibilityRole="button"
                        accessibilityLabel={plan.title}
                        onPress={() =>
                          router.push({ pathname: '/plans/[id]', params: { id: plan.id } })
                        }>
                        <SurfaceCard style={styles.planCard}>
                          <Image
                            source={getPlanCoverSource(plan)}
                            style={styles.planThumb}
                            contentFit="cover"
                          />
                          <View style={styles.planCopy}>
                            <ThemedText variant="caption2" color="textSecondary">
                              {plan.type === 'trip' ? 'Trip' : 'Hangout'} ·{' '}
                              {spotsLeft === 0 ? 'Full' : `${spotsLeft} spots left`}
                            </ThemedText>
                            <ThemedText variant="headline" numberOfLines={1}>
                              {plan.title}
                            </ThemedText>
                            <ThemedText variant="footnote" color="textSecondary" numberOfLines={1}>
                              {plan.meetingPointName}
                            </ThemedText>
                            <ThemedText variant="caption1" style={styles.planWhen}>
                              {formatPlanWhen(plan.startAt, plan.endAt)}
                            </ThemedText>
                          </View>
                        </SurfaceCard>
                      </Pressable>
                    );
                  })}
                </View>
              ) : (
                <StateView
                  kind="empty"
                  title="No public plans yet"
                  description={`${profile.name.split(' ')[0]}’s published public hangouts and trips will appear here.`}
                />
              );
            }

            return profilePosts.length > 0 ? (
              <View style={styles.listStack}>
                {profilePosts.map((post) => {
                  const imgSource = getPostImageSource(post);
                  return (
                    <SurfaceCard key={post.id} style={styles.postCard}>
                      {imgSource ? (
                        <Image
                          source={imgSource}
                          style={styles.postImage}
                          contentFit="cover"
                        />
                      ) : null}
                      <View style={styles.postBody}>
                        {post.caption ? (
                          <ThemedText variant="subhead">{post.caption}</ThemedText>
                        ) : null}
                        <View style={styles.postMetaRow}>
                          <ThemedText variant="caption1" color="textSecondary" style={styles.flex} numberOfLines={1}>
                            {post.placeLabel
                              ? `${post.placeLabel}${post.city ? ` · ${post.city}` : ''}`
                              : post.city ?? formatShortTime(post.createdAt)}
                          </ThemedText>
                          <View style={styles.postLikes}>
                            <AppIcon
                              name={post.likedByMe ? 'heart.fill' : 'heart'}
                              size={14}
                              tintColor={post.likedByMe ? theme.accent : theme.textSecondary}
                            />
                            <ThemedText variant="caption1" color="textSecondary">
                              {post.likesCount}
                            </ThemedText>
                          </View>
                        </View>
                      </View>
                    </SurfaceCard>
                  );
                })}
              </View>
            ) : (
              <StateView
                kind="empty"
                title="No posts yet"
                description={`${profile.name.split(' ')[0]}’s photos and updates will appear here.`}
              />
            );
          })()}
        </ScrollView>
      )}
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
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerAction: {
    width: TouchTarget.min,
    height: TouchTarget.min,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    paddingHorizontal: Spacing.six,
    paddingTop: Spacing.two,
    paddingBottom: Spacing.eight,
    gap: Spacing.five,
  },
  heroCard: {
    alignItems: 'center',
    paddingVertical: Spacing.six,
    paddingHorizontal: Spacing.five,
    gap: Spacing.one + 2,
  },
  avatarGap: {
    marginBottom: Spacing.one,
  },
  avatar: {
    width: 84,
    height: 84,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginBottom: Spacing.one,
  },
  centered: {
    textAlign: 'center',
  },
  statsRow: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingTop: Spacing.four,
    marginTop: Spacing.three,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  stat: {
    alignItems: 'center',
    gap: 2,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: Spacing.three,
  },
  section: {
    gap: Spacing.two,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  interestPill: {
    paddingHorizontal: Spacing.three + 2,
    paddingVertical: Spacing.two,
    borderRadius: Radii.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  listStack: {
    gap: Spacing.three,
  },
  planCard: {
    flexDirection: 'row',
    overflow: 'hidden',
  },
  planThumb: {
    width: 96,
    height: 96,
  },
  planCopy: {
    flex: 1,
    padding: Spacing.three,
    justifyContent: 'center',
    gap: 2,
  },
  planWhen: {
    fontWeight: '600',
    marginTop: 2,
  },
  postCard: {
    overflow: 'hidden',
  },
  postImage: {
    width: '100%',
    aspectRatio: 4 / 3,
  },
  postBody: {
    padding: Spacing.four,
    gap: Spacing.two,
  },
  postMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  postLikes: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
});
