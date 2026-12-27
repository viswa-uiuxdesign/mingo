import { PLAN_CATEGORIES, TRAVEL_TYPES } from '@mingo/shared';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import {
  AppIcon,
  Banner,
  CapacityStepper,
  FilterChip,
  MonthCalendar,
  PhotoBadge,
  PillButton,
  PlaceSearchField,
  StepProgress,
  SurfaceCard,
  TextField,
} from '@/components/ui';
import { Radii, Spacing, TouchTarget } from '@/constants/theme';
import { useAuth } from '@/features/auth/auth-context';
import { useChat } from '@/features/chat/chat-context';
import { usePlans } from '@/features/plans/plans-context';
import {
  buildTripWindow,
  formatTripDateRange,
  getTripDayCount,
  parseLocalDateIso,
  type TripDestination,
} from '@/features/plans/plans-service';
import { PREVIEW_PUBLIC_PROFILES } from '@/features/profile/profile-service';
import { useTheme } from '@/hooks/use-theme';

const TOTAL_STEPS = 5;

/**
 * 5-step Trip creation wizard (TRP-1 .. TRP-4):
 * 1. Basics (title, category, description, cover)
 * 2. Route & dates (ordered destinations, travel type, calendar range picker, search-only meeting point)
 * 3. Day-wise itinerary (host-curated activities per day)
 * 4. Settings & invites (visibility, approval mode, capacity, optional invites — NO budget)
 * 5. Preview & publish (creates or reuses persistent group chat)
 */
export default function CreateTripScreen() {
  const theme = useTheme();
  const { groupId } = useLocalSearchParams<{ groupId?: string }>();
  const { blockedIds } = useAuth();
  const { postPlanCardMessage } = useChat();
  const {
    tripDraft: draft,
    tripDraftSavedAt,
    hasActiveTripDraft,
    updateTripDraft,
    resetTripDraft,
    publishTrip,
  } = usePlans();

  const [step, setStep] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);

  // Step 2: destinations & dates
  const [newDestName, setNewDestName] = useState('');
  const [activeDateField, setActiveDateField] = useState<'start' | 'end' | null>(null);
  const [calendarMonth, setCalendarMonth] = useState<Date>(() => {
    const base = parseLocalDateIso(draft.startDateIso);
    return new Date(base.getFullYear(), base.getMonth(), 1);
  });

  // Step 3: day-wise itinerary composer
  const [selectedDay, setSelectedDay] = useState(1);
  const [itTime, setItTime] = useState('09:00');
  const [itActivity, setItActivity] = useState('');
  const [itPlace, setItPlace] = useState('');
  const [itNotes, setItNotes] = useState('');

  const dayCount = getTripDayCount(draft.startDateIso, draft.endDateIso);

  useEffect(() => {
    if (selectedDay > dayCount) {
      setSelectedDay(dayCount);
    }
  }, [dayCount, selectedDay]);

  const pickCoverPhoto = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.82,
    });
    if (!res.canceled && res.assets[0]?.uri) {
      updateTripDraft({ coverUri: res.assets[0].uri });
    }
  };

  const handleAddDestination = () => {
    const name = newDestName.trim();
    if (name.length < 2) {
      setError('Enter a destination name (at least 2 characters).');
      return;
    }
    const nextDest: TripDestination = {
      id: `dest-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      position: draft.destinations.length,
      name,
      city: name,
      lat: null,
      lng: null,
    };
    updateTripDraft({ destinations: [...draft.destinations, nextDest] });
    setNewDestName('');
    setError(null);
  };

  const handleMoveDestination = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= draft.destinations.length) return;
    const copy = [...draft.destinations];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    updateTripDraft({
      destinations: copy.map((d, idx) => ({ ...d, position: idx })),
    });
  };

  const handleRemoveDestination = (id: string) => {
    updateTripDraft({
      destinations: draft.destinations
        .filter((d) => d.id !== id)
        .map((d, idx) => ({ ...d, position: idx })),
    });
  };

  const handleSelectDate = (dateIso: string) => {
    if (activeDateField === 'end') {
      if (dateIso < draft.startDateIso) {
        updateTripDraft({ startDateIso: dateIso, endDateIso: draft.startDateIso });
      } else {
        updateTripDraft({ endDateIso: dateIso });
      }
      setActiveDateField(null);
    } else {
      const nextEnd = dateIso > draft.endDateIso ? dateIso : draft.endDateIso;
      updateTripDraft({ startDateIso: dateIso, endDateIso: nextEnd });
      setActiveDateField('end');
    }
    setError(null);
  };

  const handleAddItineraryItem = () => {
    const activity = itActivity.trim();
    if (activity.length < 2) {
      setError('Enter an activity name (at least 2 characters).');
      return;
    }
    const dayItems = draft.itinerary.filter((i) => i.dayNumber === selectedDay);
    const nextItem = {
      id: `it-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      dayNumber: selectedDay,
      startTime: itTime.trim() || null,
      activity,
      placeName: itPlace.trim() || null,
      notes: itNotes.trim() || null,
      position: dayItems.length,
    };
    updateTripDraft({
      itinerary: [...draft.itinerary, nextItem].sort(
        (a, b) => a.dayNumber - b.dayNumber || a.position - b.position
      ),
    });
    setItActivity('');
    setItPlace('');
    setItNotes('');
    setError(null);
  };

  const handleRemoveItineraryItem = (id: string) => {
    updateTripDraft({
      itinerary: draft.itinerary.filter((item) => item.id !== id),
    });
  };

  const toggleInviteUser = (uid: string) => {
    const exists = draft.invitedUserIds.includes(uid);
    updateTripDraft({
      invitedUserIds: exists
        ? draft.invitedUserIds.filter((x) => x !== uid)
        : [...draft.invitedUserIds, uid],
    });
  };

  const handleNext = () => {
    setError(null);
    if (step === 1) {
      if (draft.title.trim().length < 3) {
        setError('Add a trip name with at least 3 characters.');
        return;
      }
    } else if (step === 2) {
      if (draft.destinations.length === 0) {
        setError('Add at least one destination stop.');
        return;
      }
      const win = buildTripWindow(draft);
      if (new Date(win.endAt).getTime() <= new Date(win.startAt).getTime()) {
        setError('End date must be on or after the start date.');
        return;
      }
      if (draft.meetingPointName.trim().length < 2) {
        setError('Choose or enter a departure meeting point.');
        return;
      }
      if (draft.meetingPointCity.trim().length < 2) {
        setError('Add a departure city.');
        return;
      }
    }
    setStep((prev) => Math.min(TOTAL_STEPS, prev + 1));
  };

  const handleBack = () => {
    setError(null);
    if (step > 1) {
      setStep((prev) => prev - 1);
    } else {
      router.back();
    }
  };

  const handleDiscard = () => {
    const exec = () => {
      resetTripDraft();
      setStep(1);
    };
    if (Platform.OS === 'web') {
      exec();
      return;
    }
    Alert.alert('Discard trip draft?', 'Your auto-saved trip draft will be cleared.', [
      { text: 'Keep editing', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: exec },
    ]);
  };

  const handlePublish = async () => {
    setError(null);
    setPublishing(true);
    const res = await publishTrip(undefined, groupId ?? null);
    setPublishing(false);

    if (!res.ok || !res.data) {
      setError(res.error ?? 'Could not publish trip. Please try again.');
      return;
    }

    if (groupId) {
      postPlanCardMessage(groupId, res.data.id, res.data.title);
      router.replace({ pathname: '/chats/[groupId]', params: { groupId } });
      return;
    }

    router.replace({ pathname: '/plans/[id]', params: { id: res.data.id } });
  };

  const coverSource = draft.coverUri
    ? { uri: draft.coverUri }
    : draft.coverPreset === 'cafe'
      ? require('@/assets/images/hangout_cafe.jpg')
      : require('@/assets/images/trip_hills.jpg');
  const travelTypeLabel =
    TRAVEL_TYPES.find((t) => t.id === draft.travelType)?.label ?? draft.travelType;
  const categoryLabel =
    PLAN_CATEGORIES.find((c) => c.id === draft.category)?.label ?? draft.category;
  const inviteCandidates = PREVIEW_PUBLIC_PROFILES.filter(
    (p) => !blockedIds.includes(p.id)
  );
  const selectedDayItems = draft.itinerary.filter((it) => it.dayNumber === selectedDay);

  return (
    <SafeAreaView
      edges={['bottom', 'left', 'right']}
      style={[styles.safe, { backgroundColor: theme.background }]}>
      <Stack.Screen
        options={{
          title: 'New trip',
          headerShown: true,
          headerShadowVisible: false,
          headerStyle: { backgroundColor: theme.background },
          headerTintColor: theme.text,
          headerLeft: () => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={step > 1 ? 'Previous step' : 'Close'}
              onPress={handleBack}
              style={styles.headerBtn}>
              <AppIcon
                name={step > 1 ? 'chevron.left' : 'xmark'}
                size={20}
                weight="semibold"
                tintColor={theme.text}
              />
            </Pressable>
          ),
          headerRight: () =>
            hasActiveTripDraft ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Discard draft"
                onPress={handleDiscard}
                style={styles.discardBtn}>
                <ThemedText variant="caption1" color="textSecondary">
                  Discard
                </ThemedText>
              </Pressable>
            ) : null,
        }}
      />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <View style={styles.progressRow}>
            <StepProgress current={step} total={TOTAL_STEPS} />
            {tripDraftSavedAt ? (
              <ThemedText variant="caption2" color="textSecondary">
                Draft auto-saved
              </ThemedText>
            ) : null}
          </View>

          {groupId ? (
            <Banner
              tone="info"
              icon="bubble.left.and.bubble.right"
              message="Sharing into your group chat — members will get a tappable trip card."
            />
          ) : null}

          {step === 1 ? (
            <View style={styles.section}>
              <View style={styles.headingBlock}>
                <ThemedText variant="title2">Trip basics</ThemedText>
                <ThemedText variant="subhead" color="textSecondary">
                  Give your multi-day trip a memorable name, vibe, and cover photo.
                </ThemedText>
              </View>

              <View style={styles.coverPreview}>
                <Image source={coverSource} style={styles.coverImage} contentFit="cover" />
              </View>
              <View style={styles.rowGap}>
                <PillButton
                  label="Choose photo"
                  variant="outline"
                  pill
                  onPress={pickCoverPhoto}
                  style={styles.flex}
                />
                <PillButton
                  label={draft.coverPreset === 'hills' ? 'Use cafe sample' : 'Use hills sample'}
                  variant="secondary"
                  pill
                  onPress={() =>
                    updateTripDraft({
                      coverUri: null,
                      coverPreset: draft.coverPreset === 'hills' ? 'cafe' : 'hills',
                    })
                  }
                />
              </View>

              <TextField
                label="Trip name"
                placeholder="e.g. Weekend drive to Coorg"
                value={draft.title}
                maxLength={80}
                onChangeText={(text) => {
                  updateTripDraft({ title: text });
                  setError(null);
                }}
              />

              <View style={styles.fieldGroup}>
                <ThemedText variant="subhead" style={styles.bold}>
                  Category
                </ThemedText>
                <View style={styles.chipWrap}>
                  {PLAN_CATEGORIES.map((cat) => (
                    <FilterChip
                      key={cat.id}
                      label={cat.label}
                      selected={draft.category === cat.id}
                      onPress={() => updateTripDraft({ category: cat.id })}
                    />
                  ))}
                </View>
              </View>

              <TextField
                label="Description (optional)"
                placeholder="Share the vibe, pace, and what travelers should expect."
                value={draft.description}
                multiline
                maxLength={1000}
                onChangeText={(text) => updateTripDraft({ description: text })}
              />
            </View>
          ) : null}

          {step === 2 ? (
            <View style={styles.section}>
              <View style={styles.headingBlock}>
                <ThemedText variant="title2">Route &amp; dates</ThemedText>
                <ThemedText variant="subhead" color="textSecondary">
                  Add ordered destinations, pick your dates, and set a public pickup point.
                </ThemedText>
              </View>

              {/* Ordered Destinations */}
              <View style={styles.fieldGroup}>
                <ThemedText variant="subhead" style={styles.bold}>
                  Destinations (in order)
                </ThemedText>
                <View style={styles.addRow}>
                  <View style={styles.flex}>
                    <TextField
                      label="Add stop"
                      placeholder="e.g. Kushalnagar, Madikeri…"
                      value={newDestName}
                      onChangeText={setNewDestName}
                      returnKeyType="done"
                      onSubmitEditing={handleAddDestination}
                    />
                  </View>
                  <PillButton
                    label="Add"
                    variant="dark"
                    pill
                    onPress={handleAddDestination}
                  />
                </View>
                {draft.destinations.length > 0 ? (
                  <SurfaceCard style={styles.destList}>
                    {draft.destinations.map((dest, idx) => (
                      <View
                        key={dest.id}
                        style={[
                          styles.destRow,
                          idx > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.separator },
                        ]}>
                        <View
                          style={[
                            styles.destNum,
                            { backgroundColor: theme.text },
                          ]}>
                          <ThemedText variant="caption2" color="textInverse" style={styles.bold}>
                            {idx + 1}
                          </ThemedText>
                        </View>
                        <ThemedText variant="subhead" style={styles.flex} numberOfLines={1}>
                          {dest.name}
                        </ThemedText>
                        <View style={styles.destActions}>
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={`Move ${dest.name} up`}
                            disabled={idx === 0}
                            onPress={() => handleMoveDestination(idx, -1)}
                            style={[styles.iconMini, { opacity: idx === 0 ? 0.3 : 1 }]}>
                            <AppIcon name="arrow.up" size={16} tintColor={theme.text} />
                          </Pressable>
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={`Move ${dest.name} down`}
                            disabled={idx === draft.destinations.length - 1}
                            onPress={() => handleMoveDestination(idx, 1)}
                            style={[
                              styles.iconMini,
                              { opacity: idx === draft.destinations.length - 1 ? 0.3 : 1 },
                            ]}>
                            <AppIcon name="arrow.down" size={16} tintColor={theme.text} />
                          </Pressable>
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={`Remove ${dest.name}`}
                            onPress={() => handleRemoveDestination(dest.id)}
                            style={styles.iconMini}>
                            <AppIcon name="trash" size={16} tintColor={theme.danger} />
                          </Pressable>
                        </View>
                      </View>
                    ))}
                  </SurfaceCard>
                ) : (
                  <ThemedText variant="caption1" color="textSecondary">
                    Add your first stop above (e.g. Bengaluru → Coorg).
                  </ThemedText>
                )}
              </View>

              {/* Travel type */}
              <View style={styles.fieldGroup}>
                <ThemedText variant="subhead" style={styles.bold}>
                  Travel style
                </ThemedText>
                <View style={styles.chipWrap}>
                  {TRAVEL_TYPES.map((t) => (
                    <FilterChip
                      key={t.id}
                      label={t.label}
                      selected={draft.travelType === t.id}
                      onPress={() => updateTripDraft({ travelType: t.id })}
                    />
                  ))}
                </View>
              </View>

              {/* Start / End date cards + inline calendar */}
              <View style={styles.fieldGroup}>
                <ThemedText variant="subhead" style={styles.bold}>
                  Dates
                </ThemedText>
                <View style={styles.rowGap}>
                  {(['start', 'end'] as const).map((field) => {
                    const active = activeDateField === field;
                    const iso = field === 'start' ? draft.startDateIso : draft.endDateIso;
                    const lbl = parseLocalDateIso(iso).toLocaleDateString('en-IN', {
                      weekday: 'short',
                      month: 'short',
                      day: 'numeric',
                    });
                    return (
                      <Pressable
                        key={field}
                        accessibilityRole="button"
                        onPress={() => setActiveDateField(active ? null : field)}
                        style={[
                          styles.dateBox,
                          {
                            backgroundColor: theme.surfaceElevated,
                            borderColor: active ? theme.text : theme.borderStrong,
                            borderWidth: active ? 2 : 1,
                          },
                        ]}>
                        <ThemedText variant="caption2" color="textSecondary">
                          {field === 'start' ? 'Start date' : 'End date'}
                        </ThemedText>
                        <ThemedText variant="subhead" style={styles.bold}>
                          {lbl}
                        </ThemedText>
                      </Pressable>
                    );
                  })}
                </View>
                <ThemedText variant="caption1" color="textSecondary">
                  {formatTripDateRange(draft.startDateIso, draft.endDateIso)}
                </ThemedText>

                {activeDateField ? (
                  <MonthCalendar
                    month={calendarMonth}
                    onChangeMonth={setCalendarMonth}
                    selectedStart={draft.startDateIso}
                    selectedEnd={draft.endDateIso}
                    onSelectDate={handleSelectDate}
                  />
                ) : null}
              </View>

              {/* Departure meeting point (search-only via shared PlaceSearchField) */}
              <View style={styles.fieldGroup}>
                <PlaceSearchField
                  label="Departure meeting point"
                  placeholder="Search a public pickup spot…"
                  city={draft.meetingPointCity}
                  selectedName={draft.meetingPointName}
                  selectedAddress={draft.meetingPointAddress}
                  onSelectPlace={(place) => {
                    updateTripDraft({
                      meetingPointName: place.name,
                      meetingPointAddress: place.address,
                      meetingPointCity: place.city || draft.meetingPointCity,
                      meetingPointLat: place.lat,
                      meetingPointLng: place.lng,
                    });
                    setError(null);
                  }}
                  onUseCustomPlace={(name) => {
                    updateTripDraft({
                      meetingPointName: name,
                      meetingPointAddress: draft.meetingPointCity,
                      meetingPointLat: null,
                      meetingPointLng: null,
                    });
                    setError(null);
                  }}
                  onClearPlace={() =>
                    updateTripDraft({
                      meetingPointName: '',
                      meetingPointAddress: '',
                      meetingPointLat: null,
                      meetingPointLng: null,
                    })
                  }
                />

                <TextField
                  label="Departure city"
                  placeholder="e.g. Bengaluru"
                  value={draft.meetingPointCity}
                  onChangeText={(text) => updateTripDraft({ meetingPointCity: text })}
                />
                <TextField
                  label="Pickup instructions (optional)"
                  placeholder="Parking info, landmark, or reporting time."
                  value={draft.instructions}
                  onChangeText={(text) => updateTripDraft({ instructions: text })}
                />
              </View>
            </View>
          ) : null}

          {step === 3 ? (
            <View style={styles.section}>
              <View style={styles.headingBlock}>
                <ThemedText variant="title2">Day-wise itinerary</ThemedText>
                <ThemedText variant="subhead" color="textSecondary">
                  Outline key stops for each day. Only you (the host) can edit this later.
                </ThemedText>
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.dayStrip}>
                {Array.from({ length: dayCount }).map((_, idx) => {
                  const d = idx + 1;
                  const count = draft.itinerary.filter((it) => it.dayNumber === d).length;
                  return (
                    <FilterChip
                      key={d}
                      label={count > 0 ? `Day ${d} (${count})` : `Day ${d}`}
                      selected={selectedDay === d}
                      onPress={() => setSelectedDay(d)}
                    />
                  );
                })}
              </ScrollView>

              <SurfaceCard style={styles.formCard}>
                <ThemedText variant="subhead" style={styles.bold}>
                  Add stop to Day {selectedDay}
                </ThemedText>
                <View style={styles.rowGap}>
                  <View style={styles.timeInputWrap}>
                    <TextField
                      label="Time"
                      placeholder="09:00"
                      value={itTime}
                      onChangeText={setItTime}
                    />
                  </View>
                  <View style={styles.flex}>
                    <TextField
                      label="Activity"
                      placeholder="e.g. Sunrise hike"
                      value={itActivity}
                      onChangeText={(t) => {
                        setItActivity(t);
                        setError(null);
                      }}
                    />
                  </View>
                </View>
                <TextField
                  label="Place (optional)"
                  placeholder="e.g. Mandalpatti Peak"
                  value={itPlace}
                  onChangeText={setItPlace}
                />
                <TextField
                  label="Notes (optional)"
                  placeholder="What to carry or quick tip"
                  value={itNotes}
                  onChangeText={setItNotes}
                />
                <PillButton
                  label={`Add to Day ${selectedDay}`}
                  variant="dark"
                  fullWidth
                  onPress={handleAddItineraryItem}
                />
              </SurfaceCard>

              {selectedDayItems.length > 0 ? (
                <View style={styles.itList}>
                  {selectedDayItems.map((item) => (
                    <SurfaceCard key={item.id} style={styles.itCard}>
                      <View style={styles.itTimeBadge}>
                        <ThemedText variant="caption2" style={styles.bold}>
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
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Delete stop"
                        onPress={() => handleRemoveItineraryItem(item.id)}
                        style={styles.iconMini}>
                        <AppIcon name="trash" size={16} tintColor={theme.danger} />
                      </Pressable>
                    </SurfaceCard>
                  ))}
                </View>
              ) : (
                <ThemedText variant="caption1" color="textSecondary">
                  No stops added for Day {selectedDay} yet — you can skip and add them anytime in the Trip Workspace.
                </ThemedText>
              )}
            </View>
          ) : null}

          {step === 4 ? (
            <View style={styles.section}>
              <View style={styles.headingBlock}>
                <ThemedText variant="title2">Settings &amp; invites</ThemedText>
                <ThemedText variant="subhead" color="textSecondary">
                  Choose who can discover and join your trip.
                </ThemedText>
              </View>

              <View style={styles.fieldGroup}>
                <ThemedText variant="subhead" style={styles.bold}>
                  Visibility
                </ThemedText>
                <View style={styles.rowGap}>
                  {(['public', 'private'] as const).map((vis) => {
                    const sel = draft.visibility === vis;
                    return (
                      <Pressable
                        key={vis}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: sel }}
                        onPress={() => updateTripDraft({ visibility: vis })}
                        style={[
                          styles.choiceCard,
                          {
                            backgroundColor: theme.surfaceElevated,
                            borderColor: sel ? theme.text : theme.border,
                            borderWidth: sel ? 2 : 1,
                          },
                        ]}>
                        <AppIcon
                          name={vis === 'public' ? 'safari' : 'lock'}
                          size={18}
                          tintColor={theme.text}
                        />
                        <ThemedText variant="subhead" style={styles.bold}>
                          {vis === 'public' ? 'Public' : 'Private'}
                        </ThemedText>
                        <ThemedText variant="caption2" color="textSecondary">
                          {vis === 'public' ? 'Shown in Explore' : 'Invite-only'}
                        </ThemedText>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <ThemedText variant="subhead" style={styles.bold}>
                  How people join
                </ThemedText>
                <View style={styles.rowGap}>
                  {(['host', 'auto'] as const).map((mode) => {
                    const sel = draft.approvalMode === mode;
                    return (
                      <Pressable
                        key={mode}
                        accessibilityRole="radio"
                        accessibilityState={{ checked: sel }}
                        onPress={() => updateTripDraft({ approvalMode: mode })}
                        style={[
                          styles.choiceCard,
                          {
                            backgroundColor: theme.surfaceElevated,
                            borderColor: sel ? theme.text : theme.border,
                            borderWidth: sel ? 2 : 1,
                          },
                        ]}>
                        <AppIcon
                          name={mode === 'host' ? 'shield' : 'checkmark.circle.fill'}
                          size={18}
                          tintColor={theme.text}
                        />
                        <ThemedText variant="subhead" style={styles.bold}>
                          {mode === 'host' ? 'Host approval' : 'Auto-join'}
                        </ThemedText>
                        <ThemedText variant="caption2" color="textSecondary">
                          {mode === 'host' ? 'Review each request' : 'Instant join'}
                        </ThemedText>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <CapacityStepper
                label="Max travelers"
                subtitle="Includes you as the host"
                value={draft.capacity}
                onChange={(capacity) => updateTripDraft({ capacity })}
              />

              <View style={styles.fieldGroup}>
                <ThemedText variant="subhead" style={styles.bold}>
                  Invite people (optional)
                </ThemedText>
                <SurfaceCard style={styles.inviteList}>
                  {inviteCandidates.map((person, idx) => {
                    const invited = draft.invitedUserIds.includes(person.id);
                    return (
                      <View
                        key={person.id}
                        style={[
                          styles.inviteRow,
                          idx > 0 && {
                            borderTopWidth: StyleSheet.hairlineWidth,
                            borderTopColor: theme.separator,
                          },
                        ]}>
                        <View style={styles.flex}>
                          <ThemedText variant="subhead">{person.name}</ThemedText>
                          <ThemedText variant="caption2" color="textSecondary">
                            @{person.username} · {person.city ?? 'MinGo'}
                          </ThemedText>
                        </View>
                        <PillButton
                          label={invited ? 'Invited' : 'Invite'}
                          variant={invited ? 'outline' : 'secondary'}
                          pill
                          onPress={() => toggleInviteUser(person.id)}
                        />
                      </View>
                    );
                  })}
                </SurfaceCard>
              </View>
            </View>
          ) : null}

          {step === 5 ? (
            <View style={styles.section}>
              <View style={styles.headingBlock}>
                <ThemedText variant="title2">Preview &amp; publish</ThemedText>
                <ThemedText variant="subhead" color="textSecondary">
                  A persistent group chat and Trip Workspace are created automatically.
                </ThemedText>
              </View>

              <SurfaceCard elevated style={styles.previewCard}>
                <View style={styles.coverPreview}>
                  <Image source={coverSource} style={styles.coverImage} contentFit="cover" />
                  <PhotoBadge
                    label={`Trip · ${travelTypeLabel} · ${draft.visibility === 'public' ? 'Public' : 'Private'}`}
                  />
                </View>
                <View style={styles.previewBody}>
                  <ThemedText variant="title3">{draft.title.trim()}</ThemedText>
                  <ThemedText variant="footnote" color="textSecondary">
                    {categoryLabel}
                  </ThemedText>

                  <View style={[styles.previewRow, { borderTopColor: theme.separator }]}>
                    <AppIcon name="map" size={16} tintColor={theme.text} />
                    <ThemedText variant="subhead" style={styles.flex}>
                      {draft.destinations.map((d) => d.name).join(' → ')}
                    </ThemedText>
                  </View>
                  <View style={styles.previewRowPlain}>
                    <AppIcon name="calendar" size={16} tintColor={theme.text} />
                    <ThemedText variant="subhead" style={styles.flex}>
                      {formatTripDateRange(draft.startDateIso, draft.endDateIso)}
                    </ThemedText>
                  </View>
                  <View style={styles.previewRowPlain}>
                    <AppIcon name="location" size={16} tintColor={theme.text} />
                    <ThemedText variant="subhead" style={styles.flex}>
                      Pickup: {draft.meetingPointName} ({draft.meetingPointCity})
                    </ThemedText>
                  </View>
                  <View style={styles.previewRowPlain}>
                    <AppIcon name="doc.text" size={16} tintColor={theme.text} />
                    <ThemedText variant="subhead" style={styles.flex}>
                      {draft.itinerary.length} itinerary stop
                      {draft.itinerary.length === 1 ? '' : 's'} planned
                    </ThemedText>
                  </View>
                  <View style={styles.previewRowPlain}>
                    <AppIcon name="person.2" size={16} tintColor={theme.text} />
                    <ThemedText variant="subhead" style={styles.flex}>
                      Up to {draft.capacity} travelers ·{' '}
                      {draft.approvalMode === 'auto' ? 'Auto-join' : 'Host approval'}
                      {draft.invitedUserIds.length > 0
                        ? ` · ${draft.invitedUserIds.length} invited`
                        : ''}
                    </ThemedText>
                  </View>
                </View>
              </SurfaceCard>
            </View>
          ) : null}

          {error ? <Banner tone="error" message={error} /> : null}
        </ScrollView>

        <View
          style={[
            styles.footer,
            { backgroundColor: theme.background, borderTopColor: theme.separator },
          ]}>
          {step < TOTAL_STEPS ? (
            <PillButton label="Continue" fullWidth onPress={handleNext} />
          ) : (
            <PillButton
              label="Publish trip"
              fullWidth
              loading={publishing}
              onPress={handlePublish}
            />
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  headerBtn: {
    width: TouchTarget.min,
    height: TouchTarget.min,
    alignItems: 'center',
    justifyContent: 'center',
  },
  discardBtn: {
    minHeight: TouchTarget.min,
    justifyContent: 'center',
    paddingHorizontal: Spacing.two,
  },
  content: {
    paddingHorizontal: Spacing.six,
    paddingTop: Spacing.two,
    paddingBottom: Spacing.six,
    gap: Spacing.five,
  },
  progressRow: { gap: Spacing.one },
  section: { gap: Spacing.four },
  headingBlock: { gap: Spacing.one },
  fieldGroup: { gap: Spacing.two },
  bold: { fontWeight: '600' },
  rowGap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  coverPreview: {
    width: '100%',
    aspectRatio: 4 / 3,
    borderRadius: Radii.lg,
    overflow: 'hidden',
    position: 'relative',
  },
  coverImage: { width: '100%', height: '100%' },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  addRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.two,
  },
  destList: { paddingHorizontal: Spacing.three, paddingVertical: Spacing.one },
  destRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two + 2,
    paddingVertical: Spacing.two + 2,
  },
  destNum: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  destActions: { flexDirection: 'row', alignItems: 'center' },
  iconMini: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateBox: {
    flex: 1,
    paddingHorizontal: Spacing.three + 2,
    paddingVertical: Spacing.three,
    borderRadius: Radii.md,
    gap: 2,
  },
  dayStrip: { gap: Spacing.two },
  formCard: { padding: Spacing.four, gap: Spacing.three },
  timeInputWrap: { width: 92 },
  itList: { gap: Spacing.two },
  itCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
    padding: Spacing.three,
  },
  itTimeBadge: {
    minWidth: 52,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: Radii.sm,
    alignItems: 'center',
  },
  choiceCard: {
    flex: 1,
    padding: Spacing.three + 2,
    borderRadius: Radii.md,
    gap: 4,
  },
  inviteList: { paddingHorizontal: Spacing.three, paddingVertical: Spacing.one },
  inviteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingVertical: Spacing.two + 2,
  },
  previewCard: { overflow: 'hidden' },
  previewBody: { padding: Spacing.four, gap: Spacing.two },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingTop: Spacing.three,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  previewRowPlain: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  footer: {
    paddingHorizontal: Spacing.six,
    paddingVertical: Spacing.four,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
