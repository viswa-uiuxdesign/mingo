import { PLAN_CATEGORIES, TRAVEL_TYPES, resolveJoinButtonState } from '@mingo/shared';
import { Image } from 'expo-image';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import {
  Alert,
  Platform,
  Pressable,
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
  Banner,
  FilterChip,
  GlassSurface,
  PillButton,
  StateView,
  SurfaceCard,
  TextField,
  UnderlineTabs,
} from '@/components/ui';
import { Radii, Spacing, TouchTarget } from '@/constants/theme';
import { useAuth } from '@/features/auth/auth-context';
import { usePlans } from '@/features/plans/plans-context';
import {
  formatPlanWhen,
  getConfirmedCount,
  getMyParticipationStatus,
  getPendingCount,
  getPlanCoverSource,
  getTripDayCount,
} from '@/features/plans/plans-service';
import { useTheme } from '@/hooks/use-theme';

type TripTab = 'overview' | 'itinerary' | 'people' | 'chat';

/**
 * Plan Detail & Trip Workspace Screen (HNG-4, JOIN-1..4, TRP-5):
 * - Full-bleed cover image with floating Liquid Glass back/save/share/report buttons
 * - Trips add Overview · Itinerary · People · Chat workspace tabs (Checklist in Phase 2)
 * - Host-only inline add/delete itinerary controls
 * - Chat tab strictly gated to host & confirmed participants (JOIN-3)
 * - Sticky bottom bar driven by shared `resolveJoinButtonState()`
 */
export default function PlanDetailScreen() {
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { userId } = useAuth();
  const {
    getPlanById,
    savedIds,
    toggleSavePlan,
    joinOrRequestPlan,
    leaveOrWithdrawPlan,
    cancelPlan,
    addItineraryItem,
    deleteItineraryItem,
  } = usePlans();

  const [busy, setBusy] = useState(false);
  const [tripTab, setTripTab] = useState<TripTab>('overview');
  const [selectedDayFilter, setSelectedDayFilter] = useState<number | 'all'>('all');
  const [showAddStop, setShowAddStop] = useState(false);
  const [stopDay, setStopDay] = useState(1);
  const [stopTime, setStopTime] = useState('09:00');
  const [stopActivity, setStopActivity] = useState('');
  const [stopPlace, setStopPlace] = useState('');
  const [stopNotes, setStopNotes] = useState('');
  const [stopError, setStopError] = useState<string | null>(null);

  const plan = id ? getPlanById(id) : undefined;
  const effectiveUserId = userId ?? 'preview-user';

  if (!plan) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: theme.background }]}>
        <Stack.Screen options={{ headerShown: true, title: 'Plan' }} />
        <View style={styles.emptyWrap}>
          <StateView
            kind="error"
            title="Plan not found"
            description="This hangout or trip may have been removed or cancelled."
            actionLabel="Go back"
            onAction={() => router.back()}
          />
        </View>
      </SafeAreaView>
    );
  }

  const isHost = plan.hostId === effectiveUserId;
  const isSaved = savedIds.includes(plan.id);
  const confirmedCount = getConfirmedCount(plan);
  const pendingCount = getPendingCount(plan);
  const spotsLeft = Math.max(0, plan.capacity - confirmedCount);
  const myStatus = getMyParticipationStatus(plan, effectiveUserId);
  const categoryLabel =
    PLAN_CATEGORIES.find((c) => c.id === plan.category)?.label ?? plan.category;

  const ctaState = resolveJoinButtonState({
    participationStatus: myStatus,
    approvalMode: plan.approvalMode,
    confirmedCount,
    capacity: plan.capacity,
  });

  const handleJoinAction = async () => {
    if (busy || plan.status === 'cancelled') return;
    if (ctaState.kind === 'view_plan') {
      if (plan.groupId) {
        router.push({
          pathname: '/chats/[groupId]',
          params: { groupId: plan.groupId },
        });
      }
      return;
    }
    if (ctaState.kind === 'pending') {
      handleLeaveOrWithdraw('Withdraw request?', 'Your pending request will be cancelled.');
      return;
    }
    if (ctaState.kind === 'full' || ctaState.kind === 'rejected') return;

    setBusy(true);
    const res = await joinOrRequestPlan(plan.id);
    setBusy(false);
    if (!res.ok) {
      Alert.alert('Unable to join', res.error ?? 'Please try again.');
    }
  };

  const handleLeaveOrWithdraw = (title: string, message: string) => {
    const exec = async () => {
      setBusy(true);
      const res = await leaveOrWithdrawPlan(plan.id);
      setBusy(false);
      if (!res.ok) {
        Alert.alert('Could not update', res.error ?? 'Please try again.');
      }
    };
    if (Platform.OS === 'web') {
      exec();
      return;
    }
    Alert.alert(title, message, [
      { text: 'Keep spot', style: 'cancel' },
      { text: 'Confirm', style: 'destructive', onPress: exec },
    ]);
  };

  const handleCancelPlan = () => {
    const exec = async () => {
      setBusy(true);
      const res = await cancelPlan(plan.id);
      setBusy(false);
      if (!res.ok) {
        Alert.alert('Unable to cancel', res.error ?? 'Please try again.');
      }
    };
    if (Platform.OS === 'web') {
      exec();
      return;
    }
    Alert.alert(
      'Cancel this plan?',
      'All confirmed and pending participants will be notified.',
      [
        { text: 'Keep plan', style: 'cancel' },
        { text: 'Cancel plan', style: 'destructive', onPress: exec },
      ]
    );
  };

  const handleShare = async () => {
    try {
      await Share.share({
        message: `${plan.title} — ${formatPlanWhen(plan.startAt, plan.endAt)} at ${plan.meetingPointName}, ${plan.meetingPointCity} on MinGo.`,
      });
    } catch {
      // User dismissed share sheet
    }
  };

  const confirmedMembers = plan.participants.filter((p) => p.status === 'confirmed');
  const progressPct = Math.min(100, Math.round((confirmedCount / plan.capacity) * 100));
  const isTrip = plan.type === 'trip';
  const canAccessChat = Boolean(plan.groupId && (isHost || myStatus === 'confirmed'));
  const travelTypeLabel = plan.travelType
    ? TRAVEL_TYPES.find((t) => t.id === plan.travelType)?.label ?? plan.travelType
    : null;
  const destinations = plan.destinations ?? [];
  const itinerary = [...(plan.itinerary ?? [])].sort(
    (a, b) => a.dayNumber - b.dayNumber || a.position - b.position
  );
  const tripDayCount = isTrip ? getTripDayCount(plan.startAt, plan.endAt) : 1;
  const visibleItinerary =
    selectedDayFilter === 'all'
      ? itinerary
      : itinerary.filter((item) => item.dayNumber === selectedDayFilter);

  const handleSaveStop = async () => {
    setStopError(null);
    if (stopActivity.trim().length < 2) {
      setStopError('Enter an activity name (at least 2 characters).');
      return;
    }
    const res = await addItineraryItem(plan.id, {
      dayNumber: stopDay,
      startTime: stopTime.trim() || null,
      activity: stopActivity.trim(),
      placeName: stopPlace.trim() || null,
      notes: stopNotes.trim() || null,
    });
    if (!res.ok) {
      setStopError(res.error ?? 'Could not add stop.');
      return;
    }
    setStopActivity('');
    setStopPlace('');
    setStopNotes('');
    setShowAddStop(false);
  };

  return (
    <View style={[styles.safe, { backgroundColor: theme.background }]}>
      <Stack.Screen options={{ headerShown: false }} />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>
        {/* Hero Photo with floating Liquid Glass controls */}
        <View style={styles.heroWrap}>
          <Image
            source={getPlanCoverSource(plan)}
            style={styles.heroImage}
            contentFit="cover"
          />

          <SafeAreaView edges={['top']} style={styles.heroTopBar}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Back"
              onPress={() => router.back()}
              style={styles.glassBtnWrap}>
              <GlassSurface variant="regular" isInteractive style={styles.glassCircle}>
                <AppIcon name="chevron.left" size={20} tintColor={theme.text} />
              </GlassSurface>
            </Pressable>

            <View style={styles.heroRightActions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Share plan"
                onPress={handleShare}
                style={styles.glassBtnWrap}>
                <GlassSurface variant="regular" isInteractive style={styles.glassCircle}>
                  <AppIcon name="square.and.arrow.up" size={18} tintColor={theme.text} />
                </GlassSurface>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel={isSaved ? 'Remove from saved' : 'Save plan'}
                onPress={() => toggleSavePlan(plan.id)}
                style={styles.glassBtnWrap}>
                <GlassSurface variant="regular" isInteractive style={styles.glassCircle}>
                  <AppIcon
                    name={isSaved ? 'heart.fill' : 'heart'}
                    size={19}
                    tintColor={isSaved ? theme.tint : theme.text}
                  />
                </GlassSurface>
              </Pressable>

              {!isHost ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Report plan"
                  onPress={() =>
                    router.push({
                      pathname: '/report',
                      params: {
                        targetType: 'plan',
                        targetId: plan.id,
                        targetLabel: plan.title,
                      },
                    })
                  }
                  style={styles.glassBtnWrap}>
                  <GlassSurface variant="regular" isInteractive style={styles.glassCircle}>
                    <AppIcon name="flag" size={18} tintColor={theme.text} />
                  </GlassSurface>
                </Pressable>
              ) : null}
            </View>
          </SafeAreaView>
        </View>

        <View style={styles.body}>
          {/* Title & badges */}
          <View style={styles.titleBlock}>
            <View style={styles.badgeRow}>
              <View style={[styles.badge, { backgroundColor: theme.surface }]}>
                <ThemedText variant="caption2" style={styles.bold}>
                  {isTrip ? 'Trip' : 'Hangout'}
                </ThemedText>
              </View>
              {travelTypeLabel ? (
                <View style={[styles.badge, { backgroundColor: theme.surface }]}>
                  <ThemedText variant="caption2" color="textSecondary">
                    {travelTypeLabel}
                  </ThemedText>
                </View>
              ) : null}
              <View style={[styles.badge, { backgroundColor: theme.surface }]}>
                <ThemedText variant="caption2" color="textSecondary">
                  {plan.visibility === 'public' ? 'Public' : 'Private'}
                </ThemedText>
              </View>
              <View style={[styles.badge, { backgroundColor: theme.surface }]}>
                <ThemedText variant="caption2" color="textSecondary">
                  {categoryLabel}
                </ThemedText>
              </View>
            </View>

            <ThemedText variant="title2" accessibilityRole="header">
              {plan.title}
            </ThemedText>
            <ThemedText variant="subhead" color="textSecondary">
              {formatPlanWhen(plan.startAt, plan.endAt)}
            </ThemedText>
          </View>

          {/* Status banners (icon + text, never color alone) */}
          {plan.status === 'cancelled' ? (
            <Banner
              tone="error"
              icon="exclamationmark.triangle.fill"
              message="This plan was cancelled by the host."
            />
          ) : plan.status === 'completed' ? (
            <Banner
              tone="info"
              icon="clock"
              message="This plan has ended. The group chat stays open to plan again!"
            />
          ) : myStatus === 'confirmed' && !isHost ? (
            <Banner
              tone="success"
              message="You're going! Group chat is open below."
            />
          ) : myStatus === 'pending' ? (
            <Banner
              tone="warning"
              message="Join request pending host approval."
            />
          ) : null}

          {/* Trip Workspace Tabs (TRP-5): Overview · Itinerary · People · Chat */}
          {isTrip ? (
            <UnderlineTabs
              spread
              selectedId={tripTab}
              onSelect={setTripTab}
              items={[
                { id: 'overview', label: 'Overview' },
                { id: 'itinerary', label: 'Itinerary', count: itinerary.length },
                { id: 'people', label: 'People', count: confirmedCount },
                { id: 'chat', label: 'Chat' },
              ]}
            />
          ) : null}

          {/* OVERVIEW (always shown for hangouts, Overview tab for trips) */}
          {!isTrip || tripTab === 'overview' ? (
            <>
              {/* Host Row */}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`View host ${plan.hostName}`}
                onPress={() =>
                  router.push({
                    pathname: '/users/[id]',
                    params: { id: plan.hostId },
                  })
                }
                style={[styles.hostRow, { borderColor: theme.separator }]}>
                <Avatar size={48} iconSize={22} />
                <View style={styles.flex}>
                  <ThemedText variant="headline">Hosted by {plan.hostName}</ThemedText>
                  <ThemedText variant="caption1" color="textSecondary">
                    @{plan.hostUsername} ·{' '}
                    {plan.approvalMode === 'auto' ? 'Auto-join enabled' : 'Host reviews requests'}
                  </ThemedText>
                </View>
                <AppIcon name="chevron.right" size={16} tintColor={theme.text} />
              </Pressable>

              {/* Ordered Destinations Route Card (Trips only) */}
              {isTrip && destinations.length > 0 ? (
                <SurfaceCard style={styles.detailCard}>
                  <View style={styles.detailRow}>
                    <AppIcon name="map" size={18} tintColor={theme.text} />
                    <ThemedText variant="headline">Route ({destinations.length} stops)</ThemedText>
                  </View>
                  <View style={styles.routeList}>
                    {destinations.map((dest, idx) => (
                      <View key={dest.id} style={styles.routeStop}>
                        <View style={[styles.routeDot, { backgroundColor: theme.text }]}>
                          <ThemedText variant="caption2" color="textInverse" style={styles.bold}>
                            {idx + 1}
                          </ThemedText>
                        </View>
                        <ThemedText variant="subhead" style={styles.flex}>
                          {dest.name}
                        </ThemedText>
                      </View>
                    ))}
                  </View>
                </SurfaceCard>
              ) : null}

              {/* Description */}
              {plan.description ? (
                <View style={styles.section}>
                  <ThemedText variant="headline">About this {isTrip ? 'trip' : 'plan'}</ThemedText>
                  <ThemedText variant="body" color="textSecondary">
                    {plan.description}
                  </ThemedText>
                </View>
              ) : null}

              {/* Meeting / pickup point */}
              <SurfaceCard style={styles.detailCard}>
                <View style={styles.detailRow}>
                  <AppIcon name="location" size={20} tintColor={theme.text} />
                  <View style={styles.flex}>
                    <ThemedText variant="headline">{plan.meetingPointName}</ThemedText>
                    <ThemedText variant="footnote" color="textSecondary">
                      {plan.meetingPointAddress || plan.meetingPointCity}
                    </ThemedText>
                  </View>
                </View>
                {plan.instructions ? (
                  <ThemedText
                    variant="footnote"
                    color="textSecondary"
                    style={[styles.instructions, { borderTopColor: theme.separator }]}>
                    {plan.instructions}
                  </ThemedText>
                ) : null}
                <View style={[styles.safetyHint, { borderTopColor: theme.separator }]}>
                  <AppIcon name="shield" size={15} tintColor={theme.textSecondary} />
                  <ThemedText variant="caption2" color="textSecondary" style={styles.flex}>
                    Public meeting point · Share your plans with a friend if meeting for the first time.
                  </ThemedText>
                </View>
              </SurfaceCard>
            </>
          ) : null}

          {/* ITINERARY TAB (Trips only, host-only editing) */}
          {isTrip && tripTab === 'itinerary' ? (
            <View style={styles.section}>
              <View style={styles.capacityHeader}>
                <ThemedText variant="headline">Day-wise itinerary</ThemedText>
                {isHost && plan.status === 'published' ? (
                  <PillButton
                    label={showAddStop ? 'Close' : 'Add stop'}
                    variant={showAddStop ? 'outline' : 'dark'}
                    pill
                    onPress={() => setShowAddStop((prev) => !prev)}
                  />
                ) : null}
              </View>

              {!isHost ? (
                <ThemedText variant="caption1" color="textSecondary">
                  Only the trip host can edit the itinerary.
                </ThemedText>
              ) : null}

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.dayStrip}>
                <FilterChip
                  label="All days"
                  selected={selectedDayFilter === 'all'}
                  onPress={() => setSelectedDayFilter('all')}
                />
                {Array.from({ length: tripDayCount }).map((_, idx) => {
                  const d = idx + 1;
                  return (
                    <FilterChip
                      key={d}
                      label={`Day ${d}`}
                      selected={selectedDayFilter === d}
                      onPress={() => setSelectedDayFilter(d)}
                    />
                  );
                })}
              </ScrollView>

              {isHost && showAddStop ? (
                <SurfaceCard style={styles.detailCard}>
                  <ThemedText variant="subhead" style={styles.bold}>
                    New itinerary stop
                  </ThemedText>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.dayStrip}>
                    {Array.from({ length: tripDayCount }).map((_, idx) => {
                      const d = idx + 1;
                      return (
                        <FilterChip
                          key={d}
                          label={`Day ${d}`}
                          selected={stopDay === d}
                          onPress={() => setStopDay(d)}
                        />
                      );
                    })}
                  </ScrollView>
                  <View style={styles.addStopRow}>
                    <View style={styles.timeCol}>
                      <TextField
                        label="Time"
                        placeholder="09:00"
                        value={stopTime}
                        onChangeText={setStopTime}
                      />
                    </View>
                    <View style={styles.flex}>
                      <TextField
                        label="Activity"
                        placeholder="e.g. Coffee estate tour"
                        value={stopActivity}
                        onChangeText={(t) => {
                          setStopActivity(t);
                          setStopError(null);
                        }}
                      />
                    </View>
                  </View>
                  <TextField
                    label="Place (optional)"
                    placeholder="Landmark or town"
                    value={stopPlace}
                    onChangeText={setStopPlace}
                  />
                  <TextField
                    label="Notes (optional)"
                    placeholder="Quick reminder for travelers"
                    value={stopNotes}
                    onChangeText={setStopNotes}
                  />
                  {stopError ? (
                    <ThemedText variant="caption1" color="danger">
                      {stopError}
                    </ThemedText>
                  ) : null}
                  <PillButton label="Save stop" fullWidth onPress={handleSaveStop} />
                </SurfaceCard>
              ) : null}

              {visibleItinerary.length > 0 ? (
                <View style={styles.itList}>
                  {visibleItinerary.map((item) => (
                    <SurfaceCard key={item.id} style={styles.itCard}>
                      <View style={[styles.itBadge, { backgroundColor: theme.surface }]}>
                        <ThemedText variant="caption2" style={styles.bold}>
                          D{item.dayNumber}
                        </ThemedText>
                        <ThemedText variant="caption2" color="textSecondary">
                          {item.startTime || 'Flex'}
                        </ThemedText>
                      </View>
                      <View style={styles.flex}>
                        <ThemedText variant="subhead" style={styles.bold}>
                          {item.activity}
                        </ThemedText>
                        {item.placeName ? (
                          <ThemedText variant="caption1" color="textSecondary">
                            {item.placeName}
                          </ThemedText>
                        ) : null}
                        {item.notes ? (
                          <ThemedText variant="caption2" color="textSecondary">
                            {item.notes}
                          </ThemedText>
                        ) : null}
                      </View>
                      {isHost ? (
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel="Delete itinerary stop"
                          onPress={() => deleteItineraryItem(plan.id, item.id)}
                          style={styles.deleteStopBtn}>
                          <AppIcon name="trash" size={16} tintColor={theme.danger} />
                        </Pressable>
                      ) : null}
                    </SurfaceCard>
                  ))}
                </View>
              ) : (
                <StateView
                  kind="empty"
                  title="No stops planned yet"
                  description={
                    isHost
                      ? 'Tap Add stop above to build your day-wise schedule.'
                      : 'The host hasn’t published stops for this day yet.'
                  }
                />
              )}
            </View>
          ) : null}

          {/* PEOPLE (always shown for hangouts, People tab for trips) */}
          {!isTrip || tripTab === 'people' ? (
            <View style={styles.section}>
              <View style={styles.capacityHeader}>
                <ThemedText variant="headline">Who&apos;s going</ThemedText>
                <ThemedText variant="footnote" color="textSecondary">
                  {confirmedCount} / {plan.capacity} ·{' '}
                  {spotsLeft === 0 ? 'Full' : `${spotsLeft} left`}
                </ThemedText>
              </View>
              <View style={[styles.progressTrack, { backgroundColor: theme.surfaceMuted }]}>
                <View
                  style={[
                    styles.progressFill,
                    { backgroundColor: theme.text, width: `${progressPct}%` },
                  ]}
                />
              </View>
              <View style={styles.membersList}>
                {confirmedMembers.slice(0, isTrip ? 50 : 6).map((member) => (
                  <Pressable
                    key={member.userId}
                    accessibilityRole="button"
                    accessibilityLabel={`View ${member.name}'s profile`}
                    onPress={() =>
                      router.push({
                        pathname: '/users/[id]',
                        params: { id: member.userId },
                      })
                    }
                    style={styles.memberRow}>
                    <Avatar uri={member.avatarUrl} size={32} iconSize={16} />
                    <ThemedText variant="subhead" style={styles.flex}>
                      {member.name}
                      {member.userId === plan.hostId ? ' (Host)' : ''}
                    </ThemedText>
                    <AppIcon name="chevron.right" size={14} tintColor={theme.textSecondary} />
                  </Pressable>
                ))}
              </View>
            </View>
          ) : null}

          {/* CHAT TAB (Trips only, JOIN-3 gated to confirmed participants & host) */}
          {isTrip && tripTab === 'chat' ? (
            canAccessChat ? (
              <SurfaceCard style={styles.detailCard}>
                <View style={styles.detailRow}>
                  <AppIcon name="bubble.left.and.bubble.right" size={20} tintColor={theme.accent} />
                  <View style={styles.flex}>
                    <ThemedText variant="headline">Trip group chat</ThemedText>
                    <ThemedText variant="footnote" color="textSecondary">
                      Coordinate pickups, share photos, and keep planning even after the trip ends.
                    </ThemedText>
                  </View>
                </View>
                <PillButton
                  label={
                    plan.status === 'completed'
                      ? 'Open group chat & plan again'
                      : 'Open group chat'
                  }
                  variant="dark"
                  fullWidth
                  onPress={() =>
                    router.push({
                      pathname: '/chats/[groupId]',
                      params: { groupId: plan.groupId! },
                    })
                  }
                />
              </SurfaceCard>
            ) : (
              <StateView
                kind="empty"
                title="Confirmed travelers only"
                description="Join or get approved for this trip to unlock the persistent group chat."
              />
            )
          ) : null}

          {/* Persistent Group Chat access button on Hangouts & Trip Overview */}
          {canAccessChat && (!isTrip || tripTab === 'overview') ? (
            <PillButton
              label={
                plan.status === 'completed'
                  ? 'Open group chat & plan again'
                  : 'Open group chat'
              }
              variant="dark"
              fullWidth
              onPress={() =>
                router.push({
                  pathname: '/chats/[groupId]',
                  params: { groupId: plan.groupId! },
                })
              }
            />
          ) : null}

          {/* Host Controls */}
          {isHost && plan.status === 'published' && (!isTrip || tripTab === 'overview' || tripTab === 'people') ? (
            <View style={styles.section}>
              <ThemedText variant="headline">Host controls</ThemedText>
              <PillButton
                label={
                  pendingCount > 0
                    ? `Manage participants (${pendingCount} pending)`
                    : 'Manage participants'
                }
                variant="outline"
                fullWidth
                onPress={() =>
                  router.push({
                    pathname: '/plans/[id]/manage',
                    params: { id: plan.id },
                  })
                }
              />
              {!isTrip || tripTab === 'overview' ? (
                <PillButton
                  label={`Cancel ${isTrip ? 'trip' : 'plan'}`}
                  variant="destructive"
                  fullWidth
                  loading={busy}
                  onPress={handleCancelPlan}
                />
              ) : null}
            </View>
          ) : null}

          {/* Non-host leave action when confirmed */}
          {!isHost && myStatus === 'confirmed' && plan.status === 'published' && (!isTrip || tripTab === 'overview' || tripTab === 'people') ? (
            <PillButton
              label={`Leave ${isTrip ? 'trip' : 'hangout'}`}
              variant="outline"
              fullWidth
              loading={busy}
              onPress={() =>
                handleLeaveOrWithdraw(
                  `Leave this ${isTrip ? 'trip' : 'hangout'}?`,
                  'Your spot will open up for someone else.'
                )
              }
            />
          ) : null}
        </View>
      </ScrollView>

      {/* Sticky Bottom Action Bar */}
      {!isHost && plan.status === 'published' ? (
        <SafeAreaView
          edges={['bottom']}
          style={[
            styles.stickyFooter,
            { backgroundColor: theme.background, borderTopColor: theme.separator },
          ]}>
          <View style={styles.footerCopy}>
            <ThemedText variant="headline">
              {spotsLeft === 0 ? 'No spots left' : `${spotsLeft} spot${spotsLeft > 1 ? 's' : ''} left`}
            </ThemedText>
            <ThemedText variant="caption1" color="textSecondary">
              {plan.approvalMode === 'auto' ? 'Instant join' : 'Host approval'}
            </ThemedText>
          </View>
          <PillButton
            label={
              ctaState.kind === 'pending'
                ? 'Withdraw'
                : ctaState.label
            }
            variant={
              ctaState.kind === 'view_plan'
                ? 'dark'
                : ctaState.kind === 'pending'
                  ? 'outline'
                  : ctaState.kind === 'full' || ctaState.kind === 'rejected'
                    ? 'secondary'
                    : 'primary'
            }
            disabled={ctaState.kind === 'full' || ctaState.kind === 'rejected'}
            loading={busy}
            onPress={handleJoinAction}
          />
        </SafeAreaView>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  emptyWrap: {
    padding: Spacing.six,
  },
  scrollContent: {
    paddingBottom: 110,
  },
  heroWrap: {
    width: '100%',
    aspectRatio: 4 / 3,
    position: 'relative',
  },
  heroImage: {
    width: '100%',
    height: '100%',
  },
  heroTopBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.four,
    paddingTop: Spacing.two,
  },
  heroRightActions: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  glassBtnWrap: {
    borderRadius: Radii.pill,
  },
  glassCircle: {
    width: TouchTarget.min - 4,
    height: TouchTarget.min - 4,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    padding: Spacing.six,
    gap: Spacing.five,
  },
  titleBlock: {
    gap: Spacing.one + 2,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
    marginBottom: Spacing.one,
  },
  badge: {
    paddingHorizontal: Spacing.three,
    paddingVertical: 4,
    borderRadius: Radii.pill,
  },
  bold: {
    fontWeight: '600',
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.four,
  },
  hostRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    paddingVertical: Spacing.four,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  section: {
    gap: Spacing.three,
  },
  detailCard: {
    padding: Spacing.four,
    gap: Spacing.three,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.three,
  },
  instructions: {
    paddingTop: Spacing.three,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  safetyHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingTop: Spacing.three,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  capacityHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  progressTrack: {
    height: 6,
    borderRadius: Radii.pill,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: Radii.pill,
  },
  membersList: {
    gap: Spacing.two + 2,
  },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  miniAvatar: {
    width: 32,
    height: 32,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stickyFooter: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.four,
    paddingHorizontal: Spacing.six,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.three,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  footerCopy: {
    gap: 1,
  },
  wsTabBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  wsTabItem: {
    minHeight: TouchTarget.min,
    justifyContent: 'center',
    paddingBottom: Spacing.two,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  routeList: {
    gap: Spacing.two + 2,
  },
  routeStop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  routeDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayStrip: {
    gap: Spacing.two,
  },
  addStopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.two,
  },
  timeCol: {
    width: 88,
  },
  itList: {
    gap: Spacing.two + 2,
  },
  itCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.three,
  },
  itBadge: {
    minWidth: 52,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: Radii.sm,
    alignItems: 'center',
  },
  deleteStopBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
