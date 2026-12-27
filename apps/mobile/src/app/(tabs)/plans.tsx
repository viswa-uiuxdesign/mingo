import { MY_PLANS_TABS, type MyPlansTab } from '@mingo/shared';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import {
  AppIcon,
  CreateActionButton,
  PillButton,
  SurfaceCard,
  UnderlineTabs,
} from '@/components/ui';
import { BottomTabInset, Radii, Spacing, TouchTarget } from '@/constants/theme';
import { useAuth } from '@/features/auth/auth-context';
import { usePlans } from '@/features/plans/plans-context';
import {
  formatPlanWhen,
  getConfirmedCount,
  getMyParticipationStatus,
  getPendingCount,
  getPlanCoverSource,
  type PlanRecord,
} from '@/features/plans/plans-service';
import { useTheme } from '@/hooks/use-theme';

const TAB_LABELS: Record<MyPlansTab, string> = {
  upcoming: 'Upcoming',
  created: 'Created',
  joined: 'Joined',
  requests: 'Requests',
  past: 'Past',
};

/**
 * My Plans screen modeled directly after Airbnb's Trips screen:
 * - Shows live Upcoming, Created, Joined, Requests, and Past plans
 * - Falls back to the matte 3D suitcase card when a tab is empty
 * - Floating dark "Create +" pill above the tab bar
 */
export default function MyPlansScreen() {
  const theme = useTheme();
  const { userId } = useAuth();
  const { plans, refreshPlans } = usePlans();
  const [activeTab, setActiveTab] = useState<MyPlansTab>('upcoming');
  const [refreshing, setRefreshing] = useState(false);

  const effectiveUserId = userId ?? 'preview-user';

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshPlans();
    } finally {
      setRefreshing(false);
    }
  };

  const getTabPlans = (tab: MyPlansTab): PlanRecord[] =>
    plans.filter((plan) => {
      const isHost = plan.hostId === effectiveUserId;
      const myStatus = getMyParticipationStatus(plan, effectiveUserId);
      const isPast = plan.status === 'completed' || plan.status === 'cancelled';

      if (tab === 'upcoming') {
        return !isPast && (isHost || myStatus === 'confirmed');
      }
      if (tab === 'created') {
        return isHost;
      }
      if (tab === 'joined') {
        return !isHost && myStatus === 'confirmed';
      }
      if (tab === 'requests') {
        return !isPast && (myStatus === 'pending' || myStatus === 'invited');
      }
      return isPast && (isHost || myStatus === 'confirmed');
    });

  const filtered = getTabPlans(activeTab);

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
        <ThemedText variant="largeTitle" accessibilityRole="header">
          My Plans
        </ThemedText>

        <UnderlineTabs
          scrollable
          selectedId={activeTab}
          onSelect={setActiveTab}
          items={MY_PLANS_TABS.map((tab) => ({
            id: tab,
            label: TAB_LABELS[tab],
            count: getTabPlans(tab).length,
          }))}
        />

        {filtered.length > 0 ? (
          <View style={styles.planList}>
            {filtered.map((plan) => {
              const isHost = plan.hostId === effectiveUserId;
              const myStatus = getMyParticipationStatus(plan, effectiveUserId);
              const pendingCount = getPendingCount(plan);
              const confirmedCount = getConfirmedCount(plan);

              const statusLabel =
                plan.status === 'cancelled'
                  ? 'Cancelled'
                  : plan.status === 'completed'
                    ? 'Ended'
                    : isHost
                      ? pendingCount > 0
                        ? `Host · ${pendingCount} pending`
                        : 'Hosting'
                      : myStatus === 'pending'
                        ? 'Pending approval'
                        : myStatus === 'invited'
                          ? 'Invited'
                          : 'Confirmed';

              const statusIcon =
                plan.status === 'cancelled'
                  ? 'exclamationmark.triangle.fill'
                  : plan.status === 'completed'
                    ? 'clock'
                    : myStatus === 'pending'
                      ? 'hourglass'
                      : 'checkmark.circle.fill';

              return (
                <Pressable
                  key={plan.id}
                  accessibilityRole="button"
                  onPress={() =>
                    router.push({
                      pathname: '/plans/[id]',
                      params: { id: plan.id },
                    })
                  }>
                  <SurfaceCard elevated style={styles.planCard}>
                    <View style={styles.cardThumbWrap}>
                      <Image
                        source={getPlanCoverSource(plan)}
                        style={styles.cardThumb}
                        contentFit="cover"
                      />
                    </View>
                    <View style={styles.cardCopy}>
                      <View style={styles.statusRow}>
                        <AppIcon
                          name={statusIcon}
                          size={12}
                          tintColor={
                            plan.status === 'cancelled'
                              ? theme.danger
                              : plan.status === 'completed'
                                ? theme.textSecondary
                                : myStatus === 'pending'
                                  ? theme.warning
                                  : theme.success
                          }
                        />
                        <ThemedText
                          variant="caption2"
                          color={plan.status === 'cancelled' ? 'danger' : 'textSecondary'}
                          style={styles.bold}>
                          {statusLabel}
                        </ThemedText>
                      </View>
                      <ThemedText variant="headline" numberOfLines={1}>
                        {plan.title}
                      </ThemedText>
                      <ThemedText variant="caption1" color="textSecondary" numberOfLines={1}>
                        {formatPlanWhen(plan.startAt, plan.endAt)}
                      </ThemedText>
                      <ThemedText variant="caption1" color="textSecondary" numberOfLines={1}>
                        {plan.meetingPointCity} · {confirmedCount}/{plan.capacity} going
                      </ThemedText>
                    </View>
                    {plan.groupId && (isHost || myStatus === 'confirmed') ? (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Open group chat for ${plan.title}`}
                        onPress={() =>
                          router.push({
                            pathname: '/chats/[groupId]',
                            params: { groupId: plan.groupId! },
                          })
                        }
                        style={[styles.chatIconBtn, { backgroundColor: theme.surface }]}>
                        <AppIcon
                          name="bubble.left.and.bubble.right"
                          size={17}
                          tintColor={theme.text}
                        />
                      </Pressable>
                    ) : (
                      <AppIcon name="chevron.right" size={16} tintColor={theme.text} />
                    )}
                  </SurfaceCard>
                </Pressable>
              );
            })}
          </View>
        ) : (
          <SurfaceCard elevated style={styles.emptyCard}>
            <View style={styles.illustrationWrap}>
              <Image
                source={require('@/assets/images/illus_empty_plans.jpg')}
                style={styles.illustration}
                contentFit="contain"
              />
            </View>
            <ThemedText variant="title3" style={styles.centered}>
              No {TAB_LABELS[activeTab].toLowerCase()} plans… yet!
            </ThemedText>
            <ThemedText
              variant="subhead"
              color="textSecondary"
              style={[styles.centered, styles.emptyCopy]}>
              Time to dust off your bags and start planning your next hangout or getaway.
            </ThemedText>
            <PillButton
              label="Start exploring"
              fullWidth
              onPress={() => router.navigate('/')}
              style={styles.cta}
            />
          </SurfaceCard>
        )}

        <View style={[styles.infoRow, { borderTopColor: theme.separator }]}>
          <AppIcon name="bubble.left.and.bubble.right" size={20} tintColor={theme.text} />
          <View style={styles.flex}>
            <ThemedText variant="headline">Groups stay connected</ThemedText>
            <ThemedText variant="footnote" color="textSecondary">
              After a plan ends, the group chat stays open so members can create new
              plans in the same conversation.
            </ThemedText>
          </View>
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
    gap: 2,
  },
  content: {
    paddingHorizontal: Spacing.six,
    paddingTop: Spacing.three,
    paddingBottom: BottomTabInset + 72,
    gap: Spacing.five,
  },
  tabBarBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  tabBar: {
    flexDirection: 'row',
    gap: Spacing.five,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  tabItem: {
    minHeight: TouchTarget.min,
    justifyContent: 'center',
    paddingBottom: Spacing.two,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabActive: {
    fontWeight: '600',
  },
  planList: {
    gap: Spacing.three,
  },
  planCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.three,
  },
  cardThumbWrap: {
    width: 72,
    height: 72,
    borderRadius: Radii.md,
    overflow: 'hidden',
  },
  cardThumb: {
    width: '100%',
    height: '100%',
  },
  cardCopy: {
    flex: 1,
    gap: 2,
  },
  chatIconBtn: {
    width: TouchTarget.min - 4,
    height: TouchTarget.min - 4,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bold: {
    fontWeight: '600',
  },
  emptyCard: {
    alignItems: 'center',
    paddingVertical: Spacing.six,
    paddingHorizontal: Spacing.five,
    gap: Spacing.three,
  },
  illustrationWrap: {
    borderRadius: Radii.lg,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
  },
  illustration: {
    width: 120,
    height: 120,
  },
  centered: {
    textAlign: 'center',
  },
  emptyCopy: {
    maxWidth: 300,
  },
  cta: {
    marginTop: Spacing.one,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.three + 2,
    paddingTop: Spacing.four,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
