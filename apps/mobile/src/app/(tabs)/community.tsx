import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import {
  AppIcon,
  Avatar,
  CreateActionButton,
  PillButton,
  StateView,
  SurfaceCard,
} from '@/components/ui';
import { BottomTabInset, Radii, Spacing, TouchTarget } from '@/constants/theme';
import { useAuth } from '@/features/auth/auth-context';
import { formatShortTime } from '@/features/chat/chat-service';
import { usePosts } from '@/features/posts/posts-context';
import { getPostImageSource } from '@/features/posts/posts-service';
import {
  fetchSuggestedProfiles,
  type SuggestedProfileCard,
} from '@/features/profile/profile-service';
import { useTheme } from '@/hooks/use-theme';

/**
 * Redesigned Community tab (Step 6 EXP):
 * - Horizontal Suggested People rail (compact Airbnb cards with avatar & Follow pill)
 * - Photo-first Community Posts feed with like, save, share, report, and delete
 */
export default function CommunityScreen() {
  const theme = useTheme();
  const { userId, draft, blockedIds, toggleFollow } = useAuth();
  const { posts, toggleLikePost, toggleSavePost, deletePost, refreshPosts } = usePosts();

  const [people, setPeople] = useState<SuggestedProfileCard[]>([]);
  const [loadingPeople, setLoadingPeople] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const effectiveUserId = userId ?? 'preview-user';

  useEffect(() => {
    let active = true;
    setLoadingPeople(true);
    fetchSuggestedProfiles(userId, blockedIds)
      .then((rows) => {
        if (active) setPeople(rows);
      })
      .catch(() => {
        if (active) setPeople([]);
      })
      .finally(() => {
        if (active) setLoadingPeople(false);
      });
    return () => {
      active = false;
    };
  }, [userId, blockedIds]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      const [rows] = await Promise.all([
        fetchSuggestedProfiles(userId, blockedIds).catch(() => people),
        refreshPosts(),
      ]);
      setPeople(rows);
    } finally {
      setRefreshing(false);
    }
  };

  const visiblePosts = posts.filter((p) => !blockedIds.includes(p.authorId));

  const handleFollowPress = async (personId: string) => {
    if (busyId) return;
    setBusyId(personId);
    const res = await toggleFollow(personId);
    setBusyId(null);
    if (!res.ok && res.error) {
      Alert.alert('Unable to update follow', res.error);
    }
  };

  const handleDeletePost = (postId: string) => {
    const exec = async () => {
      await deletePost(postId);
    };
    if (Platform.OS === 'web') {
      exec();
      return;
    }
    Alert.alert('Delete post?', 'This post will be removed from the community feed.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: exec },
    ]);
  };

  const handleSharePost = async (authorName: string, caption: string | null) => {
    try {
      await Share.share({
        message: `${authorName} on MinGo: ${caption ?? 'Check out this post!'}`,
      });
    } catch {
      // Dismissed
    }
  };

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.safe, { backgroundColor: theme.background }]}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={theme.text}
          />
        }>
        <View style={styles.headerRow}>
          <View style={styles.flex}>
            <ThemedText variant="largeTitle" accessibilityRole="header">
              Community
            </ThemedText>
            <ThemedText variant="subhead" color="textSecondary">
              People to follow &amp; local moments
            </ThemedText>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Create post"
            onPress={() => router.push('/posts/new')}
            style={[styles.composeBtn, { backgroundColor: theme.surface }]}>
            <AppIcon name="pencil" size={18} tintColor={theme.text} />
          </Pressable>
        </View>

        {/* Horizontal Suggested People rail */}
        <View style={styles.section}>
          <ThemedText variant="title3" style={styles.paddedX}>
            People to follow
          </ThemedText>
          {loadingPeople ? (
            <ActivityIndicator color={theme.accent} style={styles.loader} />
          ) : people.length === 0 ? (
            <View style={styles.paddedX}>
              <ThemedText variant="footnote" color="textSecondary">
                No new suggestions right now.
              </ThemedText>
            </View>
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.peopleRail}>
              {people.map((person) => {
                const isFollowing = draft.followedIds.includes(person.id);
                return (
                  <SurfaceCard key={person.id} elevated style={styles.personCard}>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() =>
                        router.push({
                          pathname: '/users/[id]',
                          params: { id: person.id },
                        })
                      }
                      style={styles.personTop}>
                      <Avatar uri={person.avatarUrl} size={52} iconSize={24} />
                      <ThemedText variant="subhead" style={styles.bold} numberOfLines={1}>
                        {person.name}
                      </ThemedText>
                      <ThemedText variant="caption2" color="textSecondary" numberOfLines={1}>
                        {person.city || `@${person.username}`}
                      </ThemedText>
                    </Pressable>
                    <PillButton
                      label={isFollowing ? 'Following' : 'Follow'}
                      variant={isFollowing ? 'outline' : 'dark'}
                      pill
                      fullWidth
                      loading={busyId === person.id}
                      onPress={() => handleFollowPress(person.id)}
                    />
                  </SurfaceCard>
                );
              })}
            </ScrollView>
          )}
        </View>

        {/* Photo-first Community Posts feed */}
        <View style={[styles.section, styles.paddedX]}>
          <ThemedText variant="title3">Recent posts</ThemedText>
          {visiblePosts.length === 0 ? (
            <StateView
              kind="empty"
              title="No posts yet"
              description="Share a photo or local find to kick off the conversation."
              actionLabel="Create post"
              onAction={() => router.push('/posts/new')}
            />
          ) : (
            <View style={styles.postsList}>
              {visiblePosts.map((post) => {
                const imgSource = getPostImageSource(post);
                const isMine = post.authorId === effectiveUserId;
                return (
                  <SurfaceCard key={post.id} elevated style={styles.postCard}>
                    <View style={styles.postAuthorRow}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`View ${post.authorName}'s profile`}
                        onPress={() =>
                          router.push({
                            pathname: '/users/[id]',
                            params: { id: post.authorId },
                          })
                        }
                        style={styles.authorTap}>
                        <Avatar size={36} iconSize={17} />
                        <View style={styles.flex}>
                          <ThemedText variant="subhead" style={styles.bold}>
                            {post.authorName}
                          </ThemedText>
                          <ThemedText variant="caption2" color="textSecondary" numberOfLines={1}>
                            {post.placeLabel || post.city || `@${post.authorUsername}`} ·{' '}
                            {formatShortTime(post.createdAt)}
                          </ThemedText>
                        </View>
                      </Pressable>
                      {isMine ? (
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel="Delete post"
                          onPress={() => handleDeletePost(post.id)}
                          style={styles.postIconBtn}>
                          <AppIcon name="trash" size={16} tintColor={theme.textSecondary} />
                        </Pressable>
                      ) : (
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel="Report post"
                          onPress={() =>
                            router.push({
                              pathname: '/report',
                              params: {
                                targetType: 'post',
                                targetId: post.id,
                                targetLabel: `post by ${post.authorName}`,
                              },
                            })
                          }
                          style={styles.postIconBtn}>
                          <AppIcon name="flag" size={16} tintColor={theme.textSecondary} />
                        </Pressable>
                      )}
                    </View>

                    {imgSource ? (
                      <View style={styles.postImageWrap}>
                        <Image
                          source={imgSource}
                          style={styles.postImage}
                          contentFit="cover"
                        />
                      </View>
                    ) : null}

                    {post.caption ? (
                      <ThemedText variant="subhead" style={styles.caption}>
                        {post.caption}
                      </ThemedText>
                    ) : null}

                    <View style={[styles.postActions, { borderTopColor: theme.separator }]}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={post.likedByMe ? 'Unlike post' : 'Like post'}
                        onPress={() => toggleLikePost(post.id)}
                        style={styles.actionItem}>
                        <AppIcon
                          name={post.likedByMe ? 'heart.fill' : 'heart'}
                          size={19}
                          tintColor={post.likedByMe ? theme.tint : theme.text}
                        />
                        <ThemedText variant="caption1">{post.likesCount}</ThemedText>
                      </Pressable>

                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={post.savedByMe ? 'Unsave post' : 'Save post'}
                        onPress={() => toggleSavePost(post.id)}
                        style={styles.actionItem}>
                        <AppIcon
                          name={post.savedByMe ? 'bookmark.fill' : 'bookmark'}
                          size={18}
                          tintColor={theme.text}
                        />
                        <ThemedText variant="caption1">
                          {post.savedByMe ? 'Saved' : 'Save'}
                        </ThemedText>
                      </Pressable>

                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Share post"
                        onPress={() => handleSharePost(post.authorName, post.caption)}
                        style={styles.actionItem}>
                        <AppIcon name="square.and.arrow.up" size={18} tintColor={theme.text} />
                      </Pressable>
                    </View>
                  </SurfaceCard>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>

      <CreateActionButton floating />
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
    paddingTop: Spacing.three,
    paddingBottom: BottomTabInset + 80,
    gap: Spacing.five,
  },
  paddedX: {
    paddingHorizontal: Spacing.six,
  },
  headerRow: {
    paddingHorizontal: Spacing.six,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  composeBtn: {
    width: TouchTarget.min,
    height: TouchTarget.min,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  section: {
    gap: Spacing.three,
  },
  loader: {
    paddingVertical: Spacing.four,
  },
  peopleRail: {
    paddingHorizontal: Spacing.six,
    gap: Spacing.three,
  },
  personCard: {
    width: 146,
    padding: Spacing.three + 2,
    gap: Spacing.three,
    alignItems: 'center',
  },
  personTop: {
    alignItems: 'center',
    gap: 4,
    width: '100%',
  },
  bold: {
    fontWeight: '600',
  },
  postsList: {
    gap: Spacing.four,
  },
  postCard: {
    padding: 0,
    overflow: 'hidden',
  },
  postAuthorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.four,
    gap: Spacing.two,
  },
  authorTap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  postIconBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  postImageWrap: {
    width: '100%',
    aspectRatio: 4 / 3,
  },
  postImage: {
    width: '100%',
    height: '100%',
  },
  caption: {
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.three,
  },
  postActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.three,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  actionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 32,
  },
});
