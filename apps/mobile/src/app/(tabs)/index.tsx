import { EXPLORE_FEEDS, type ExploreFeed } from '@mingo/shared';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import {
  AppIcon,
  CreateActionButton,
  FilterChip,
  GlassSurface,
  PhotoBadge,
  StateView,
  type AppIconName,
} from '@/components/ui';
import {
  BottomTabInset,
  Radii,
  Shadows,
  Spacing,
  TouchTarget,
} from '@/constants/theme';
import { useAuth } from '@/features/auth/auth-context';
import { usePlans } from '@/features/plans/plans-context';
import {
  formatPlanWhen,
  getConfirmedCount,
  getPlanCoverSource,
} from '@/features/plans/plans-service';
import { useTheme } from '@/hooks/use-theme';
import { isSupabaseConfigured } from '@/lib/supabase';

interface CategoryTab {
  id: string;
  label: string;
  icon: AppIconName;
}

const CATEGORY_TABS: CategoryTab[] = [
  { id: 'all', label: 'Explore', icon: 'sparkles' },
  { id: 'coffee', label: 'Coffee', icon: 'cup.and.saucer' },
  { id: 'outdoors', label: 'Outdoors', icon: 'figure.hiking' },
  { id: 'weekend', label: 'Trips', icon: 'suitcase' },
  { id: 'food', label: 'Food', icon: 'fork.knife' },
  { id: 'music', label: 'Music', icon: 'music.note' },
  { id: 'sports', label: 'Fitness', icon: 'figure.run' },
  { id: 'arts', label: 'Arts', icon: 'paintpalette' },
];

const FEED_LABELS: Record<ExploreFeed, string> = {
  for_you: 'For You',
  following: 'Following',
  nearby: 'Nearby',
};

/**
 * Explore screen matched closely to the Airbnb reference UI with
 * Apple Liquid Glass applied strictly to floating controls & overlays:
 * - Centered floating Liquid Glass search pill -> opens Global /search
 * - Circular outlined filter button -> toggles interactive filter bar
 * - Thin-stroke icon-over-label category strip with 2px underline
 * - Photo-first listing cards opening /plans/[id] with real spots remaining & save toggle
 * - Floating dark "Create +" capsule pill above the bottom tab bar
 */
export default function ExploreScreen() {
  const theme = useTheme();
  const { draft, blockedIds } = useAuth();
  const { plans, savedIds, toggleSavePlan, refreshPlans } = usePlans();
  const [selectedFeed, setSelectedFeed] = useState<ExploreFeed>('for_you');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [showFilters, setShowFilters] = useState(false);
  const [typeFilter, setTypeFilter] = useState<'all' | 'hangout' | 'trip'>('all');
  const [approvalFilter, setApprovalFilter] = useState<'all' | 'auto' | 'host'>('all');
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshPlans();
    } finally {
      setRefreshing(false);
    }
  };

  const cityLabel = draft.city || 'Bengaluru';
  const activeFiltersCount =
    (typeFilter !== 'all' ? 1 : 0) + (approvalFilter !== 'all' ? 1 : 0);

  const visiblePlans = plans.filter((plan) => {
    if (plan.status !== 'published' || plan.visibility !== 'public') return false;
    if (blockedIds.includes(plan.hostId)) return false;
    if (selectedCategory !== 'all' && plan.category !== selectedCategory) return false;
    if (typeFilter !== 'all' && plan.type !== typeFilter) return false;
    if (approvalFilter !== 'all' && plan.approvalMode !== approvalFilter) return false;
    if (selectedFeed === 'following') {
      return draft.followedIds.includes(plan.hostId);
    }
    return true;
  });

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.safe, { backgroundColor: theme.background }]}>
      {/* Airbnb-style floating Liquid Glass search header */}
      <View
        style={[
          styles.headerChrome,
          { backgroundColor: theme.background, borderBottomColor: theme.separator },
        ]}>
        <View style={styles.searchRow}>
          <Pressable
            accessibilityRole="search"
            accessibilityLabel={`Search plans, people, and places in ${cityLabel}`}
            onPress={() => router.push('/search')}
            style={[styles.searchPressable, Shadows.card]}>
            <GlassSurface variant="regular" isInteractive style={styles.searchPill}>
              <AppIcon
                name="magnifyingglass"
                size={18}
                weight="semibold"
                tintColor={theme.text}
              />
              <View style={styles.searchCopy}>
                <ThemedText variant="subhead" style={styles.searchTitle} numberOfLines={1}>
                  {cityLabel}
                </ThemedText>
                <ThemedText variant="caption1" color="textSecondary" numberOfLines={1}>
                  Search people, places &amp; plans
                </ThemedText>
              </View>
            </GlassSurface>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Filter plans"
            onPress={() => setShowFilters((prev) => !prev)}
            style={[styles.filterShadow, Shadows.card]}>
            <GlassSurface variant="regular" isInteractive style={styles.filterCircle}>
              <AppIcon
                name="slider.horizontal.3"
                size={17}
                tintColor={activeFiltersCount > 0 ? theme.accent : theme.text}
              />
            </GlassSurface>
          </Pressable>
        </View>

        {showFilters ? (
          <View style={styles.filterPanel}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterChips}>
              <FilterChip
                label="All types"
                selected={typeFilter === 'all'}
                onPress={() => setTypeFilter('all')}
              />
              <FilterChip
                label="Hangouts"
                selected={typeFilter === 'hangout'}
                onPress={() => setTypeFilter('hangout')}
              />
              <FilterChip
                label="Trips"
                selected={typeFilter === 'trip'}
                onPress={() => setTypeFilter('trip')}
              />
              <FilterChip
                label="Auto-join"
                selected={approvalFilter === 'auto'}
                onPress={() =>
                  setApprovalFilter((prev) => (prev === 'auto' ? 'all' : 'auto'))
                }
              />
              <FilterChip
                label="Host approval"
                selected={approvalFilter === 'host'}
                onPress={() =>
                  setApprovalFilter((prev) => (prev === 'host' ? 'all' : 'host'))
                }
              />
              {activeFiltersCount > 0 ? (
                <FilterChip
                  label="Clear"
                  selected={false}
                  onPress={() => {
                    setTypeFilter('all');
                    setApprovalFilter('all');
                  }}
                />
              ) : null}
            </ScrollView>
          </View>
        ) : null}

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoryStrip}>
          {CATEGORY_TABS.map((cat) => {
            const active = selectedCategory === cat.id;
            return (
              <Pressable
                key={cat.id}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                onPress={() => setSelectedCategory(cat.id)}
                style={[
                  styles.categoryItem,
                  {
                    borderBottomColor: active ? theme.text : 'transparent',
                  },
                ]}>
                <AppIcon
                  name={cat.icon}
                  size={21}
                  tintColor={active ? theme.text : theme.textSecondary}
                />
                <ThemedText
                  variant="caption2"
                  color={active ? 'text' : 'textSecondary'}
                  style={active ? styles.categoryLabelActive : undefined}>
                  {cat.label}
                </ThemedText>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.feedContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={theme.text}
          />
        }>
        {/* Subtle feed mode switch */}
        <View style={styles.feedSwitch}>
          {EXPLORE_FEEDS.map((feed) => {
            const active = selectedFeed === feed;
            return (
              <Pressable
                key={feed}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                onPress={() => setSelectedFeed(feed)}
                style={[
                  styles.feedPill,
                  {
                    backgroundColor: active ? theme.text : theme.surface,
                    borderColor: active ? theme.text : theme.separator,
                  },
                ]}>
                <ThemedText
                  variant="caption1"
                  color={active ? 'textInverse' : 'text'}
                  style={styles.feedPillLabel}>
                  {FEED_LABELS[feed]}
                </ThemedText>
              </Pressable>
            );
          })}
        </View>

        {selectedFeed === 'nearby' && !isSupabaseConfigured ? (
          <View style={[styles.nearbyBanner, { borderColor: theme.separator }]}>
            <AppIcon name="location" size={16} tintColor={theme.text} />
            <ThemedText variant="caption1" color="textSecondary" style={styles.flex}>
              List view for {cityLabel} · Map discovery arrives in Phase 2.
            </ThemedText>
          </View>
        ) : null}

        {visiblePlans.length > 0 ? (
          <View style={styles.cards}>
            {visiblePlans.map((plan) => {
              const isSaved = savedIds.includes(plan.id);
              const confirmed = getConfirmedCount(plan);
              const spotsLeft = Math.max(0, plan.capacity - confirmed);
              return (
                <Pressable
                  key={plan.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${plan.title}, hosted by ${plan.hostName}`}
                  onPress={() =>
                    router.push({
                      pathname: '/plans/[id]',
                      params: { id: plan.id },
                    })
                  }
                  style={styles.card}>
                  <View style={styles.imageFrame}>
                    <Image
                      source={getPlanCoverSource(plan)}
                      style={styles.cardImage}
                      contentFit="cover"
                      transition={200}
                    />

                    <PhotoBadge label={plan.type === 'trip' ? 'Trip' : 'Hangout'} />

                    {/* White-stroked heart on dark translucent clear glass */}
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={isSaved ? 'Remove from saved' : 'Save plan'}
                      accessibilityState={{ selected: isSaved }}
                      onPress={() => toggleSavePlan(plan.id)}
                      style={styles.saveButtonWrap}>
                      <View style={styles.saveCircle}>
                        <AppIcon
                          name={isSaved ? 'heart.fill' : 'heart'}
                          size={22}
                          weight="medium"
                          tintColor={isSaved ? '#FF385C' : '#FFFFFF'}
                        />
                      </View>
                    </Pressable>

                    {/* Subtle Airbnb pagination dots */}
                    <View style={styles.dotsRow} pointerEvents="none">
                      {[0, 1, 2, 3, 4].map((dot) => (
                        <View
                          key={dot}
                          style={[
                            styles.dot,
                            dot === 0 ? styles.dotActive : styles.dotInactive,
                          ]}
                        />
                      ))}
                    </View>
                  </View>

                  <View style={styles.cardMeta}>
                    <View style={styles.cardTitleRow}>
                      <ThemedText variant="headline" style={styles.flex} numberOfLines={1}>
                        {plan.title}
                      </ThemedText>
                      <View style={styles.spotsBadge}>
                        <AppIcon name="person.2" size={14} tintColor={theme.text} />
                        <ThemedText variant="footnote">
                          {spotsLeft === 0 ? 'Full' : `${spotsLeft} left`}
                        </ThemedText>
                      </View>
                    </View>
                    <ThemedText variant="subhead" color="textSecondary" numberOfLines={1}>
                      {plan.meetingPointName} · Hosted by {plan.hostName}
                    </ThemedText>
                    <ThemedText variant="subhead" color="textSecondary">
                      {plan.meetingPointCity}
                    </ThemedText>
                    <ThemedText variant="subhead" style={styles.whenText}>
                      {formatPlanWhen(plan.startAt, plan.endAt)}
                    </ThemedText>
                  </View>
                </Pressable>
              );
            })}
          </View>
        ) : (
          <StateView
            kind="empty"
            title={
              selectedFeed === 'following'
                ? 'Follow people to fill this feed'
                : 'No plans in this category yet'
            }
            description={
              selectedFeed === 'following'
                ? 'Visit Community to discover and follow hosts who share your interests.'
                : 'Try another category or create the first hangout or trip.'
            }
          />
        )}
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
  headerChrome: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingTop: Spacing.two,
    gap: Spacing.two,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingHorizontal: Spacing.five,
  },
  searchPressable: {
    flex: 1,
    borderRadius: Radii.pill,
  },
  searchPill: {
    minHeight: 54,
    borderRadius: Radii.pill,
    paddingHorizontal: Spacing.four,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.three,
  },
  searchCopy: {
    flex: 1,
    gap: 1,
  },
  searchTitle: {
    fontWeight: '600',
  },
  filterShadow: {
    borderRadius: Radii.pill,
  },
  filterCircle: {
    width: TouchTarget.min,
    height: TouchTarget.min,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterPanel: {
    paddingBottom: Spacing.one,
  },
  filterChips: {
    paddingHorizontal: Spacing.five,
    gap: Spacing.two,
  },
  categoryStrip: {
    paddingHorizontal: Spacing.five,
    gap: Spacing.five + 4,
  },
  categoryItem: {
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.one,
    paddingBottom: Spacing.two,
    borderBottomWidth: 2,
  },
  categoryLabelActive: {
    fontWeight: '600',
  },
  feedContent: {
    paddingHorizontal: Spacing.five,
    paddingTop: Spacing.three + 2,
    paddingBottom: BottomTabInset + 72,
    gap: Spacing.four,
  },
  feedSwitch: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  feedPill: {
    minHeight: 34,
    paddingHorizontal: Spacing.four,
    borderRadius: Radii.pill,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  feedPillLabel: {
    fontWeight: '600',
  },
  nearbyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three + 2,
    paddingVertical: Spacing.two + 2,
    borderRadius: Radii.md,
    borderWidth: 1,
  },
  cards: {
    gap: Spacing.six,
  },
  card: {
    gap: Spacing.three,
  },
  imageFrame: {
    width: '100%',
    aspectRatio: 4 / 3,
    borderRadius: Radii.lg,
    overflow: 'hidden',
    position: 'relative',
  },
  cardImage: {
    width: '100%',
    height: '100%',
  },
  typeBadge: {
    position: 'absolute',
    top: Spacing.three,
    left: Spacing.three,
    paddingHorizontal: Spacing.three,
    paddingVertical: 5,
    borderRadius: Radii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
  },
  badgeText: {
    color: '#222222',
    fontWeight: '600',
  },
  saveButtonWrap: {
    position: 'absolute',
    top: Spacing.two,
    right: Spacing.two,
    minWidth: TouchTarget.min,
    minHeight: TouchTarget.min,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveCircle: {
    width: 36,
    height: 36,
    borderRadius: Radii.pill,
    backgroundColor: 'rgba(0, 0, 0, 0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotsRow: {
    position: 'absolute',
    bottom: Spacing.three,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  dotActive: {
    backgroundColor: '#FFFFFF',
  },
  dotInactive: {
    backgroundColor: 'rgba(255, 255, 255, 0.55)',
    width: 5,
    height: 5,
  },
  cardMeta: {
    gap: 2,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  spotsBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  whenText: {
    fontWeight: '600',
    marginTop: 2,
  },
});
