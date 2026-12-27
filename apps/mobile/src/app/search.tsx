import { SEARCH_TABS, type SearchTab } from '@mingo/shared';
import { Image } from 'expo-image';
import { router, Stack } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { AppIcon, Avatar, StateView, SurfaceCard, UnderlineTabs } from '@/components/ui';
import { Radii, Shadows, Spacing, TouchTarget } from '@/constants/theme';
import { useAuth } from '@/features/auth/auth-context';
import {
  formatPlanWhen,
  getConfirmedCount,
  getPlanCoverSource,
  PREVIEW_PLACES,
} from '@/features/plans/plans-service';
import { usePlans } from '@/features/plans/plans-context';
import { usePosts } from '@/features/posts/posts-context';
import { PREVIEW_PUBLIC_PROFILES } from '@/features/profile/profile-service';
import { useTheme } from '@/hooks/use-theme';

const TAB_LABELS: Record<SearchTab, string> = {
  all: 'All',
  people: 'People',
  places: 'Places',
  posts: 'Posts',
  hangouts: 'Hangouts',
  trips: 'Trips',
};

/**
 * Global Search screen (SRC-1 .. SRC-3):
 * - Autofocused floating Liquid Glass-style search bar
 * - Recent searches with single delete & Clear all
 * - 6 result tabs: All, People, Places, Posts, Hangouts, Trips
 */
export default function SearchScreen() {
  const theme = useTheme();
  const { blockedIds } = useAuth();
  const { plans } = usePlans();
  const {
    posts,
    recentSearches,
    addRecentSearch,
    removeRecentSearch,
    clearRecentSearches,
  } = usePosts();

  const [query, setQuery] = useState('');
  const [activeTab, setActiveTab] = useState<SearchTab>('all');

  const q = query.trim().toLowerCase();
  const hasQuery = q.length >= 1;
  const webNoOutline =
    Platform.OS === 'web' ? ({ outlineStyle: 'none' } as never) : undefined;

  const results = useMemo(() => {
    if (!hasQuery) {
      return { people: [], places: [], posts: [], hangouts: [], trips: [] };
    }
    const people = PREVIEW_PUBLIC_PROFILES.filter(
      (p) =>
        !blockedIds.includes(p.id) &&
        (p.name.toLowerCase().includes(q) ||
          p.username.toLowerCase().includes(q) ||
          (p.city ?? '').toLowerCase().includes(q))
    );
    const places = PREVIEW_PLACES.filter(
      (pl) =>
        pl.name.toLowerCase().includes(q) ||
        pl.address.toLowerCase().includes(q) ||
        (pl.city ?? '').toLowerCase().includes(q)
    );
    const matchedPosts = posts.filter(
      (po) =>
        !blockedIds.includes(po.authorId) &&
        ((po.caption ?? '').toLowerCase().includes(q) ||
          (po.placeLabel ?? '').toLowerCase().includes(q) ||
          (po.city ?? '').toLowerCase().includes(q) ||
          po.authorName.toLowerCase().includes(q))
    );
    const visiblePlans = plans.filter(
      (p) =>
        p.status === 'published' &&
        p.visibility === 'public' &&
        !blockedIds.includes(p.hostId) &&
        (p.title.toLowerCase().includes(q) ||
          p.meetingPointName.toLowerCase().includes(q) ||
          p.meetingPointCity.toLowerCase().includes(q) ||
          p.hostName.toLowerCase().includes(q))
    );
    return {
      people,
      places,
      posts: matchedPosts,
      hangouts: visiblePlans.filter((p) => p.type === 'hangout'),
      trips: visiblePlans.filter((p) => p.type === 'trip'),
    };
  }, [hasQuery, q, blockedIds, posts, plans]);

  const totalMatches =
    results.people.length +
    results.places.length +
    results.posts.length +
    results.hangouts.length +
    results.trips.length;

  const submitQuery = (val: string) => {
    setQuery(val);
    if (val.trim().length >= 2) {
      addRecentSearch(val.trim());
    }
  };

  const showSection = (tab: SearchTab) => activeTab === 'all' || activeTab === tab;

  return (
    <SafeAreaView
      edges={['top', 'bottom', 'left', 'right']}
      style={[styles.safe, { backgroundColor: theme.background }]}>
      <Stack.Screen options={{ headerShown: false }} />

      {/* Search Header */}
      <View
        style={[
          styles.header,
          { backgroundColor: theme.background, borderBottomColor: theme.separator },
        ]}>
        <View style={styles.searchRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back"
            onPress={() => router.back()}
            style={styles.backBtn}>
            <AppIcon name="chevron.left" size={21} tintColor={theme.text} />
          </Pressable>

          <View
            style={[
              styles.searchBar,
              Shadows.card,
              {
                backgroundColor: theme.surfaceElevated,
                borderColor: theme.separator,
              },
            ]}>
            <AppIcon name="magnifyingglass" size={18} tintColor={theme.text} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              onSubmitEditing={() => submitQuery(query)}
              placeholder="Search people, places, hangouts…"
              placeholderTextColor={theme.textSecondary}
              autoFocus
              returnKeyType="search"
              style={[styles.input, { color: theme.text }, webNoOutline]}
            />
            {query.length > 0 ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Clear search"
                onPress={() => setQuery('')}
                style={styles.clearBtn}>
                <AppIcon name="xmark.circle.fill" size={18} tintColor={theme.textSecondary} />
              </Pressable>
            ) : null}
          </View>
        </View>

        {hasQuery ? (
          <UnderlineTabs
            scrollable
            padded
            selectedId={activeTab}
            onSelect={setActiveTab}
            items={SEARCH_TABS.map((tab) => ({ id: tab, label: TAB_LABELS[tab] }))}
          />
        ) : null}
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        {!hasQuery ? (
          <View style={styles.section}>
            <View style={styles.recentHeader}>
              <ThemedText variant="headline">Recent searches</ThemedText>
              {recentSearches.length > 0 ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Clear all recent searches"
                  hitSlop={8}
                  onPress={clearRecentSearches}>
                  <ThemedText variant="caption1" style={styles.underline}>
                    Clear all
                  </ThemedText>
                </Pressable>
              ) : null}
            </View>

            {recentSearches.length === 0 ? (
              <ThemedText variant="subhead" color="textSecondary">
                Your recent searches will appear here.
              </ThemedText>
            ) : (
              <View style={[styles.list, { borderTopColor: theme.separator }]}>
                {recentSearches.map((item) => (
                  <View
                    key={item}
                    style={[styles.recentRow, { borderBottomColor: theme.separator }]}>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => submitQuery(item)}
                      style={styles.recentTap}>
                      <AppIcon name="history" size={17} tintColor={theme.textSecondary} />
                      <ThemedText variant="body" style={styles.flex}>
                        {item}
                      </ThemedText>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Remove ${item}`}
                      onPress={() => removeRecentSearch(item)}
                      style={styles.clearBtn}>
                      <AppIcon name="xmark" size={15} tintColor={theme.textSecondary} />
                    </Pressable>
                  </View>
                ))}
              </View>
            )}
          </View>
        ) : totalMatches === 0 ? (
          <StateView
            kind="empty"
            title={`No results for "${query.trim()}"`}
            description="Try searching for a city, coffee spot, hangout title, or username."
          />
        ) : (
          <View style={styles.resultsWrap}>
            {showSection('hangouts') && results.hangouts.length > 0 ? (
              <View style={styles.section}>
                <ThemedText variant="headline">Hangouts</ThemedText>
                {results.hangouts.map((plan) => (
                  <Pressable
                    key={plan.id}
                    accessibilityRole="button"
                    accessibilityLabel={`Open hangout ${plan.title}`}
                    onPress={() => {
                      addRecentSearch(query);
                      router.push({ pathname: '/plans/[id]', params: { id: plan.id } });
                    }}>
                    <SurfaceCard elevated style={styles.resultCard}>
                      <Image
                        source={getPlanCoverSource(plan)}
                        style={styles.resultThumb}
                        contentFit="cover"
                      />
                      <View style={styles.flex}>
                        <ThemedText variant="headline" numberOfLines={1}>
                          {plan.title}
                        </ThemedText>
                        <ThemedText variant="caption1" color="textSecondary" numberOfLines={1}>
                          {plan.meetingPointCity} · {formatPlanWhen(plan.startAt, plan.endAt)}
                        </ThemedText>
                        <ThemedText variant="caption2" color="textSecondary">
                          {getConfirmedCount(plan)}/{plan.capacity} going
                        </ThemedText>
                      </View>
                      <AppIcon name="chevron.right" size={15} tintColor={theme.text} />
                    </SurfaceCard>
                  </Pressable>
                ))}
              </View>
            ) : null}

            {showSection('trips') && results.trips.length > 0 ? (
              <View style={styles.section}>
                <ThemedText variant="headline">Trips</ThemedText>
                {results.trips.map((plan) => (
                  <Pressable
                    key={plan.id}
                    accessibilityRole="button"
                    accessibilityLabel={`Open trip ${plan.title}`}
                    onPress={() => {
                      addRecentSearch(query);
                      router.push({ pathname: '/plans/[id]', params: { id: plan.id } });
                    }}>
                    <SurfaceCard elevated style={styles.resultCard}>
                      <Image
                        source={getPlanCoverSource(plan)}
                        style={styles.resultThumb}
                        contentFit="cover"
                      />
                      <View style={styles.flex}>
                        <ThemedText variant="headline" numberOfLines={1}>
                          {plan.title}
                        </ThemedText>
                        <ThemedText variant="caption1" color="textSecondary" numberOfLines={1}>
                          {plan.meetingPointCity} · {formatPlanWhen(plan.startAt, plan.endAt)}
                        </ThemedText>
                      </View>
                      <AppIcon name="chevron.right" size={15} tintColor={theme.text} />
                    </SurfaceCard>
                  </Pressable>
                ))}
              </View>
            ) : null}

            {showSection('people') && results.people.length > 0 ? (
              <View style={styles.section}>
                <ThemedText variant="headline">People</ThemedText>
                <View style={[styles.list, { borderTopColor: theme.separator }]}>
                  {results.people.map((person) => (
                    <Pressable
                      key={person.id}
                      accessibilityRole="button"
                      accessibilityLabel={`Open ${person.name}'s profile`}
                      onPress={() => {
                        addRecentSearch(query);
                        router.push({ pathname: '/users/[id]', params: { id: person.id } });
                      }}
                      style={[styles.recentRow, { borderBottomColor: theme.separator }]}>
                      <Avatar uri={person.avatarUrl} size={40} iconSize={18} />
                      <View style={styles.flex}>
                        <ThemedText variant="headline">{person.name}</ThemedText>
                        <ThemedText variant="caption1" color="textSecondary">
                          @{person.username} · {person.city}
                        </ThemedText>
                      </View>
                      <AppIcon name="chevron.right" size={15} tintColor={theme.text} />
                    </Pressable>
                  ))}
                </View>
              </View>
            ) : null}

            {showSection('places') && results.places.length > 0 ? (
              <View style={styles.section}>
                <ThemedText variant="headline">Places</ThemedText>
                <View style={[styles.list, { borderTopColor: theme.separator }]}>
                  {results.places.map((pl) => (
                    <Pressable
                      key={pl.placeId}
                      accessibilityRole="button"
                      accessibilityLabel={`Search place ${pl.name}`}
                      onPress={() => {
                        addRecentSearch(pl.name);
                        setQuery(pl.city ?? pl.name);
                      }}
                      style={[styles.recentRow, { borderBottomColor: theme.separator }]}>
                      <AppIcon name="location" size={18} tintColor={theme.text} />
                      <View style={styles.flex}>
                        <ThemedText variant="subhead" style={styles.bold}>
                          {pl.name}
                        </ThemedText>
                        <ThemedText variant="caption1" color="textSecondary" numberOfLines={1}>
                          {pl.address}
                        </ThemedText>
                      </View>
                    </Pressable>
                  ))}
                </View>
              </View>
            ) : null}

            {showSection('posts') && results.posts.length > 0 ? (
              <View style={styles.section}>
                <ThemedText variant="headline">Posts</ThemedText>
                {results.posts.map((post) => (
                  <Pressable
                    key={post.id}
                    accessibilityRole="button"
                    accessibilityLabel={`Open post by ${post.authorName}`}
                    onPress={() => {
                      addRecentSearch(query);
                      router.navigate('/(tabs)/community');
                    }}>
                    <SurfaceCard style={styles.postResult}>
                      <ThemedText variant="caption2" color="textSecondary" style={styles.bold}>
                        {post.authorName} {post.city ? `· ${post.city}` : ''}
                      </ThemedText>
                      <ThemedText variant="subhead" numberOfLines={2}>
                        {post.caption}
                      </ThemedText>
                    </SurfaceCard>
                  </Pressable>
                ))}
              </View>
            ) : null}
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
  },
  header: {
    paddingTop: Spacing.two,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.three,
  },
  backBtn: {
    width: TouchTarget.min - 4,
    height: TouchTarget.min - 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchBar: {
    flex: 1,
    minHeight: 46,
    borderRadius: Radii.pill,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.four,
    gap: Spacing.two,
  },
  input: {
    flex: 1,
    fontSize: 15,
    paddingVertical: Spacing.two,
  },
  clearBtn: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabs: {
    paddingHorizontal: Spacing.five,
    gap: Spacing.five,
  },
  tabItem: {
    minHeight: 42,
    justifyContent: 'center',
    paddingBottom: Spacing.two,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  bold: {
    fontWeight: '600',
  },
  underline: {
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  content: {
    padding: Spacing.five,
    gap: Spacing.five,
  },
  section: {
    gap: Spacing.three,
  },
  recentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  list: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  recentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.three,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  recentTap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  resultsWrap: {
    gap: Spacing.five,
  },
  resultCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.three,
  },
  resultThumb: {
    width: 60,
    height: 60,
    borderRadius: Radii.md,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  postResult: {
    padding: Spacing.four,
    gap: 4,
  },
});
