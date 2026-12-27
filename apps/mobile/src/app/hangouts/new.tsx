import { PLAN_CATEGORIES, type PlanApprovalMode, type PlanVisibility } from '@mingo/shared';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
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
import { useChat } from '@/features/chat/chat-context';
import { usePlans } from '@/features/plans/plans-context';
import {
  buildHangoutWindow,
  formatHangoutSummary,
  formatTime12h,
  parseLocalDateIso,
  timeToMinutes,
  toLocalDateIso,
} from '@/features/plans/plans-service';
import { useTheme } from '@/hooks/use-theme';

const TOTAL_STEPS = 4;
const HOURS_12 = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const MINUTE_OPTIONS = ['00', '15', '30', '45'];

function parseTime24(hhmm: string): { hour12: number; minute: string; period: 'AM' | 'PM' } {
  const [hRaw, mRaw] = hhmm.split(':').map(Number);
  const h = Number.isFinite(hRaw) ? hRaw : 9;
  const m = Number.isFinite(mRaw) ? mRaw : 30;
  const period: 'AM' | 'PM' = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  const closestMin = MINUTE_OPTIONS.reduce((best, cur) =>
    Math.abs(Number(cur) - m) < Math.abs(Number(best) - m) ? cur : best
  );
  return { hour12, minute: closestMin, period };
}

function toTime24(hour12: number, minute: string, period: 'AM' | 'PM'): string {
  let h = hour12 % 12;
  if (period === 'PM') h += 12;
  return `${String(h).padStart(2, '0')}:${minute}`;
}

function getUpcomingDays(count = 7) {
  const list: { iso: string; weekday: string; day: number; month: string }[] = [];
  const base = new Date();
  base.setHours(0, 0, 0, 0);
  for (let i = 0; i < count; i++) {
    const d = new Date(base);
    d.setDate(base.getDate() + i);
    list.push({
      iso: toLocalDateIso(d),
      weekday: i === 0 ? 'Today' : d.toLocaleDateString('en-IN', { weekday: 'short' }),
      day: d.getDate(),
      month: d.toLocaleDateString('en-IN', { month: 'short' }),
    });
  }
  return list;
}

/**
 * Hangout creation wizard (HNG-1 .. HNG-5):
 * - Auto-saves draft to AsyncStorage on every change
 * - Interactive calendar date strip + shared MonthCalendar + 12-hour AM/PM start/end picker
 * - Shared search-only PlaceSearchField (results shown ONLY while actively searching)
 * - Visibility (Public/Private), Approval (Auto/Host), Capacity (2–500)
 * - Intentionally omits any budget or ID-verification fields per owner decisions
 */
export default function CreateHangoutScreen() {
  const theme = useTheme();
  const { groupId } = useLocalSearchParams<{ groupId?: string }>();
  const { postPlanCardMessage } = useChat();
  const {
    hangoutDraft: draft,
    draftSavedAt,
    hasActiveDraft,
    updateHangoutDraft,
    resetHangoutDraft,
    publishHangout,
  } = usePlans();

  const [step, setStep] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);

  // Date & time inline picker state
  const selectedDateObj = parseLocalDateIso(draft.dateIso);
  const [showCalendar, setShowCalendar] = useState(false);
  const [calendarMonth, setCalendarMonth] = useState(
    () => new Date(selectedDateObj.getFullYear(), selectedDateObj.getMonth(), 1)
  );
  const [activeTimeField, setActiveTimeField] = useState<'start' | 'end' | null>(null);

  const pickCoverPhoto = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.8,
    });
    if (!result.canceled && result.assets[0]?.uri) {
      updateHangoutDraft({ coverUri: result.assets[0].uri });
    }
  };

  const handleSelectDate = (dateIso: string) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const chosen = parseLocalDateIso(dateIso);
    const diffDays = Math.max(
      0,
      Math.round((chosen.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
    );
    updateHangoutDraft({ dateIso, dayOffset: diffDays });
    setCalendarMonth(new Date(chosen.getFullYear(), chosen.getMonth(), 1));
    setError(null);
  };

  const resolvedEndTime = draft.endTime || '11:30';

  const handleTimePartChange = (patch: Partial<{ hour12: number; minute: string; period: 'AM' | 'PM' }>) => {
    const targetField = activeTimeField ?? 'start';
    const currentValue = targetField === 'start' ? draft.startTime : resolvedEndTime;
    const cur = parseTime24(currentValue);
    const next = { ...cur, ...patch };
    const next24 = toTime24(next.hour12, next.minute, next.period);
    if (targetField === 'start') {
      updateHangoutDraft({ startTime: next24 });
    } else {
      updateHangoutDraft({ endTime: next24 });
    }
    setError(null);
  };

  const handleNext = () => {
    setError(null);
    if (step === 1) {
      if (draft.title.trim().length < 3) {
        setError('Add a title with at least 3 characters.');
        return;
      }
    } else if (step === 2) {
      const window = buildHangoutWindow(draft);
      if (new Date(window.startAt).getTime() < Date.now() - 5 * 60 * 1000) {
        setError('Choose a start date and time in the future.');
        return;
      }
      if (new Date(window.endAt).getTime() <= new Date(window.startAt).getTime()) {
        setError('End time must be after start time.');
        return;
      }
      if (draft.meetingPointName.trim().length < 2) {
        setError('Choose or enter a public meeting point.');
        return;
      }
      if (draft.meetingPointCity.trim().length < 2) {
        setError('Add the city for this hangout.');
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

  const handleDiscardDraft = () => {
    const confirm = () => {
      resetHangoutDraft();
      setShowCalendar(false);
      setActiveTimeField(null);
      setStep(1);
    };
    if (Platform.OS === 'web') {
      confirm();
      return;
    }
    Alert.alert('Discard draft?', 'Your saved hangout draft will be cleared.', [
      { text: 'Keep editing', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: confirm },
    ]);
  };

  const handlePublish = async () => {
    setError(null);
    setPublishing(true);
    const res = await publishHangout(undefined, groupId ?? null);
    setPublishing(false);

    if (!res.ok || !res.data) {
      setError(res.error ?? 'Could not publish hangout. Please try again.');
      return;
    }

    if (groupId) {
      postPlanCardMessage(groupId, res.data.id, res.data.title);
      router.replace({
        pathname: '/chats/[groupId]',
        params: { groupId },
      });
      return;
    }

    router.replace({
      pathname: '/plans/[id]',
      params: { id: res.data.id },
    });
  };

  const startTimeFormatted = formatTime12h(draft.startTime);
  const endTimeFormatted = formatTime12h(resolvedEndTime);
  const hasInvalidTimeRange = timeToMinutes(resolvedEndTime) <= timeToMinutes(draft.startTime);
  const parsedTime = parseTime24(
    activeTimeField === 'end' ? resolvedEndTime : draft.startTime
  );
  const upcomingDays = getUpcomingDays(7);
  const categoryLabel =
    PLAN_CATEGORIES.find((c) => c.id === draft.category)?.label ?? draft.category;
  const coverSource = draft.coverUri
    ? { uri: draft.coverUri }
    : draft.coverPreset === 'hills'
      ? require('@/assets/images/trip_hills.jpg')
      : require('@/assets/images/hangout_cafe.jpg');

  return (
    <SafeAreaView
      edges={['bottom', 'left', 'right']}
      style={[styles.safe, { backgroundColor: theme.background }]}>
      <Stack.Screen
        options={{
          title: 'New hangout',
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
            hasActiveDraft ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Discard draft"
                onPress={handleDiscardDraft}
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
            {draftSavedAt ? (
              <ThemedText variant="caption2" color="textSecondary">
                Draft auto-saved
              </ThemedText>
            ) : null}
          </View>

          {groupId ? (
            <Banner
              tone="info"
              icon="bubble.left.and.bubble.right"
              message="Posting into your group chat — members will see a tappable plan card."
            />
          ) : null}

          {step === 1 ? (
            <View style={styles.section}>
              <View style={styles.headingBlock}>
                <ThemedText variant="title2">Hangout basics</ThemedText>
                <ThemedText variant="subhead" color="textSecondary">
                  Give your meet-up a clear name and pick a category.
                </ThemedText>
              </View>

              <TextField
                label="Title"
                value={draft.title}
                onChangeText={(text) => {
                  updateHangoutDraft({ title: text });
                  if (error) setError(null);
                }}
                placeholder="e.g. Sunday Pour-Over & Sketch"
                maxLength={80}
                helperText={`${draft.title.length}/80`}
              />

              <View style={styles.fieldGroup}>
                <ThemedText variant="footnote" style={styles.label}>
                  Category
                </ThemedText>
                <View style={styles.chipWrap}>
                  {PLAN_CATEGORIES.map((cat) => (
                    <FilterChip
                      key={cat.id}
                      label={cat.label}
                      selected={draft.category === cat.id}
                      onPress={() => updateHangoutDraft({ category: cat.id })}
                    />
                  ))}
                </View>
              </View>

              <TextField
                label="Description (optional)"
                value={draft.description}
                onChangeText={(text) => updateHangoutDraft({ description: text })}
                placeholder="What should people expect or bring?"
                multiline
                maxLength={1000}
                helperText={`${draft.description.length}/1000`}
              />

              <View style={styles.fieldGroup}>
                <ThemedText variant="footnote" style={styles.label}>
                  Cover photo (optional)
                </ThemedText>
                <View style={styles.coverPreview}>
                  <Image
                    source={coverSource}
                    style={styles.coverImage}
                    contentFit="cover"
                  />
                </View>
                <View style={styles.coverActions}>
                  <PillButton
                    label="Choose photo"
                    variant="outline"
                    onPress={pickCoverPhoto}
                    style={styles.flex}
                  />
                  <PillButton
                    label={draft.coverPreset === 'cafe' ? 'Use outdoors' : 'Use cafe'}
                    variant="secondary"
                    onPress={() =>
                      updateHangoutDraft({
                        coverUri: null,
                        coverPreset: draft.coverPreset === 'cafe' ? 'hills' : 'cafe',
                      })
                    }
                  />
                </View>
              </View>
            </View>
          ) : null}

          {step === 2 ? (
            <View style={styles.section}>
              <View style={styles.headingBlock}>
                <ThemedText variant="title2">When &amp; where</ThemedText>
                <ThemedText variant="subhead" color="textSecondary">
                  Pick a date, time, and public meeting point.
                </ThemedText>
              </View>

              {/* Date section: Airbnb-style horizontal strip + expandable Month Calendar */}
              <View style={styles.fieldGroup}>
                <View style={styles.sectionHeaderRow}>
                  <ThemedText variant="footnote" style={styles.label}>
                    Date
                  </ThemedText>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={showCalendar ? 'Hide calendar' : 'Open calendar'}
                    onPress={() => setShowCalendar((prev) => !prev)}
                    style={styles.inlineLink}>
                    <AppIcon name="calendar" size={14} tintColor={theme.text} />
                    <ThemedText variant="caption1" style={styles.underlineLink}>
                      {showCalendar ? 'Close calendar' : 'Full calendar'}
                    </ThemedText>
                  </Pressable>
                </View>

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.dateStrip}>
                  {upcomingDays.map((item) => {
                    const selected = draft.dateIso === item.iso;
                    return (
                      <Pressable
                        key={item.iso}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        onPress={() => handleSelectDate(item.iso)}
                        style={[
                          styles.dateCard,
                          {
                            backgroundColor: selected ? theme.text : theme.surface,
                            borderColor: selected ? theme.text : theme.separator,
                          },
                        ]}>
                        <ThemedText
                          variant="caption2"
                          color={selected ? 'textInverse' : 'textSecondary'}
                          style={styles.dateWeekday}>
                          {item.weekday}
                        </ThemedText>
                        <ThemedText
                          variant="title3"
                          color={selected ? 'textInverse' : 'text'}
                          style={styles.bold}>
                          {item.day}
                        </ThemedText>
                        <ThemedText
                          variant="caption2"
                          color={selected ? 'textInverse' : 'textSecondary'}>
                          {item.month}
                        </ThemedText>
                      </Pressable>
                    );
                  })}
                </ScrollView>

                {showCalendar ? (
                  <MonthCalendar
                    month={calendarMonth}
                    onChangeMonth={setCalendarMonth}
                    selectedStart={draft.dateIso}
                    onSelectDate={handleSelectDate}
                  />
                ) : null}
              </View>

              {/* Time section: Both Starts and Ends are directly tappable (no Duration chips needed) */}
              <View style={styles.fieldGroup}>
                <ThemedText variant="footnote" style={styles.label}>
                  Time
                </ThemedText>

                <View
                  style={[
                    styles.timePairCard,
                    {
                      backgroundColor: theme.surfaceElevated,
                      borderColor: hasInvalidTimeRange ? theme.danger : theme.borderStrong,
                    },
                  ]}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Start time ${startTimeFormatted}`}
                    accessibilityState={{ expanded: activeTimeField === 'start' }}
                    onPress={() =>
                      setActiveTimeField((prev) => (prev === 'start' ? null : 'start'))
                    }
                    style={[
                      styles.timeHalf,
                      {
                        borderRightColor: theme.separator,
                        backgroundColor:
                          activeTimeField === 'start' ? theme.surface : 'transparent',
                      },
                    ]}>
                    <ThemedText variant="caption2" color="textSecondary">
                      Starts
                    </ThemedText>
                    <ThemedText variant="headline">{startTimeFormatted}</ThemedText>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`End time ${endTimeFormatted}`}
                    accessibilityState={{ expanded: activeTimeField === 'end' }}
                    onPress={() =>
                      setActiveTimeField((prev) => (prev === 'end' ? null : 'end'))
                    }
                    style={[
                      styles.timeHalf,
                      {
                        backgroundColor:
                          activeTimeField === 'end' ? theme.surface : 'transparent',
                      },
                    ]}>
                    <ThemedText variant="caption2" color="textSecondary">
                      Ends
                    </ThemedText>
                    <ThemedText
                      variant="headline"
                      color={hasInvalidTimeRange ? 'danger' : 'text'}>
                      {endTimeFormatted}
                    </ThemedText>
                  </Pressable>
                </View>

                {activeTimeField ? (
                  <SurfaceCard style={styles.timePickerCard}>
                    <View style={styles.sectionHeaderRow}>
                      <ThemedText variant="footnote" style={styles.bold}>
                        {activeTimeField === 'start' ? 'Set start time' : 'Set end time'}
                      </ThemedText>
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => setActiveTimeField(null)}
                        style={styles.inlineLink}>
                        <ThemedText variant="caption1" style={styles.underlineLink}>
                          Done
                        </ThemedText>
                      </Pressable>
                    </View>

                    <View style={styles.timePickerRow}>
                      <ThemedText variant="caption1" color="textSecondary" style={styles.bold}>
                        Hour
                      </ThemedText>
                      <View style={styles.chipWrap}>
                        {HOURS_12.map((hr) => (
                          <FilterChip
                            key={hr}
                            label={String(hr)}
                            selected={parsedTime.hour12 === hr}
                            onPress={() => handleTimePartChange({ hour12: hr })}
                          />
                        ))}
                      </View>
                    </View>

                    <View style={styles.timePickerSplit}>
                      <View style={styles.flex}>
                        <ThemedText
                          variant="caption1"
                          color="textSecondary"
                          style={[styles.bold, styles.smallGap]}>
                          Minutes
                        </ThemedText>
                        <View style={styles.chipWrap}>
                          {MINUTE_OPTIONS.map((min) => (
                            <FilterChip
                              key={min}
                              label={`:${min}`}
                              selected={parsedTime.minute === min}
                              onPress={() => handleTimePartChange({ minute: min })}
                            />
                          ))}
                        </View>
                      </View>
                      <View>
                        <ThemedText
                          variant="caption1"
                          color="textSecondary"
                          style={[styles.bold, styles.smallGap]}>
                          Period
                        </ThemedText>
                        <View style={styles.periodToggle}>
                          {(['AM', 'PM'] as const).map((p) => {
                            const sel = parsedTime.period === p;
                            return (
                              <Pressable
                                key={p}
                                accessibilityRole="button"
                                accessibilityLabel={p}
                                accessibilityState={{ selected: sel }}
                                onPress={() => handleTimePartChange({ period: p })}
                                style={[
                                  styles.periodBtn,
                                  {
                                    backgroundColor: sel ? theme.text : theme.surface,
                                    borderColor: sel ? theme.text : theme.border,
                                  },
                                ]}>
                                <ThemedText
                                  variant="caption1"
                                  color={sel ? 'textInverse' : 'text'}
                                  style={styles.bold}>
                                  {p}
                                </ThemedText>
                              </Pressable>
                            );
                          })}
                        </View>
                      </View>
                    </View>
                  </SurfaceCard>
                ) : null}

                <Banner
                  tone={hasInvalidTimeRange ? 'error' : 'info'}
                  icon={hasInvalidTimeRange ? 'exclamationmark.circle.fill' : 'clock'}
                  message={formatHangoutSummary(draft)}
                />
              </View>

              <TextField
                label="City"
                value={draft.meetingPointCity}
                onChangeText={(text) => {
                  updateHangoutDraft({ meetingPointCity: text });
                  if (error) setError(null);
                }}
                placeholder="Any city (e.g. Bengaluru, Mumbai, London)"
              />

              {/* Public meeting point — search-only via shared PlaceSearchField */}
              <PlaceSearchField
                label="Public meeting point"
                placeholder="Type to search cafe, park, or landmark"
                city={draft.meetingPointCity}
                selectedName={draft.meetingPointName}
                selectedAddress={draft.meetingPointAddress}
                onSelectPlace={(place) => {
                  updateHangoutDraft({
                    meetingPointName: place.name,
                    meetingPointAddress: place.address,
                    meetingPointCity: place.city || draft.meetingPointCity,
                    meetingPointLat: place.lat,
                    meetingPointLng: place.lng,
                  });
                  if (error) setError(null);
                }}
                onUseCustomPlace={(name) => {
                  updateHangoutDraft({
                    meetingPointName: name,
                    meetingPointAddress: draft.meetingPointCity,
                    meetingPointLat: null,
                    meetingPointLng: null,
                  });
                  if (error) setError(null);
                }}
                onClearPlace={() =>
                  updateHangoutDraft({
                    meetingPointName: '',
                    meetingPointAddress: '',
                    meetingPointLat: null,
                    meetingPointLng: null,
                  })
                }
              />

              <TextField
                label="Arrival instructions (optional)"
                value={draft.instructions}
                onChangeText={(text) => updateHangoutDraft({ instructions: text })}
                placeholder="e.g. Meet near the north entrance by the benches"
                multiline
                maxLength={500}
              />
            </View>
          ) : null}

          {step === 3 ? (
            <View style={styles.section}>
              <View style={styles.headingBlock}>
                <ThemedText variant="title2">Access &amp; group size</ThemedText>
                <ThemedText variant="subhead" color="textSecondary">
                  Decide who can discover and join your hangout.
                </ThemedText>
              </View>

              <View style={styles.fieldGroup}>
                <ThemedText variant="footnote" style={styles.label}>
                  Visibility
                </ThemedText>
                {(
                  [
                    {
                      id: 'public',
                      title: 'Public',
                      desc: 'Visible in Explore and search to people in this city.',
                    },
                    {
                      id: 'private',
                      title: 'Private',
                      desc: 'Only visible to people you invite or active group members.',
                    },
                  ] as { id: PlanVisibility; title: string; desc: string }[]
                ).map((opt) => {
                  const selected = draft.visibility === opt.id;
                  return (
                    <Pressable
                      key={opt.id}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: selected }}
                      onPress={() => updateHangoutDraft({ visibility: opt.id })}
                      style={[
                        styles.radioCard,
                        {
                          backgroundColor: theme.surfaceElevated,
                          borderColor: selected ? theme.text : theme.border,
                          borderWidth: selected ? 2 : 1,
                        },
                      ]}>
                      <View style={styles.flex}>
                        <ThemedText variant="headline">{opt.title}</ThemedText>
                        <ThemedText variant="footnote" color="textSecondary">
                          {opt.desc}
                        </ThemedText>
                      </View>
                      <View
                        style={[
                          styles.radioDot,
                          {
                            borderColor: selected ? theme.text : theme.borderStrong,
                            borderWidth: selected ? 7 : 1.5,
                          },
                        ]}
                      />
                    </Pressable>
                  );
                })}
              </View>

              <View style={styles.fieldGroup}>
                <ThemedText variant="footnote" style={styles.label}>
                  How people join
                </ThemedText>
                {(
                  [
                    {
                      id: 'auto',
                      title: 'Auto-join',
                      desc: 'Members join instantly until all spots are filled.',
                    },
                    {
                      id: 'host',
                      title: 'Host approval',
                      desc: 'Review join requests before adding members to the group chat.',
                    },
                  ] as { id: PlanApprovalMode; title: string; desc: string }[]
                ).map((opt) => {
                  const selected = draft.approvalMode === opt.id;
                  return (
                    <Pressable
                      key={opt.id}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: selected }}
                      onPress={() => updateHangoutDraft({ approvalMode: opt.id })}
                      style={[
                        styles.radioCard,
                        {
                          backgroundColor: theme.surfaceElevated,
                          borderColor: selected ? theme.text : theme.border,
                          borderWidth: selected ? 2 : 1,
                        },
                      ]}>
                      <View style={styles.flex}>
                        <ThemedText variant="headline">{opt.title}</ThemedText>
                        <ThemedText variant="footnote" color="textSecondary">
                          {opt.desc}
                        </ThemedText>
                      </View>
                      <View
                        style={[
                          styles.radioDot,
                          {
                            borderColor: selected ? theme.text : theme.borderStrong,
                            borderWidth: selected ? 7 : 1.5,
                          },
                        ]}
                      />
                    </Pressable>
                  );
                })}
              </View>

              <CapacityStepper
                label="Capacity"
                subtitle="Includes you as the host (2–500 people)."
                value={draft.capacity}
                onChange={(capacity) => updateHangoutDraft({ capacity })}
              />
            </View>
          ) : null}

          {step === 4 ? (
            <View style={styles.section}>
              <View style={styles.headingBlock}>
                <ThemedText variant="title2">Preview &amp; publish</ThemedText>
                <ThemedText variant="subhead" color="textSecondary">
                  A persistent group chat is created automatically when you publish.
                </ThemedText>
              </View>

              <SurfaceCard elevated style={styles.previewCard}>
                <View style={styles.coverPreview}>
                  <Image
                    source={coverSource}
                    style={styles.coverImage}
                    contentFit="cover"
                  />
                  <PhotoBadge
                    label={`Hangout · ${draft.visibility === 'public' ? 'Public' : 'Private'}`}
                  />
                </View>
                <View style={styles.previewBody}>
                  <ThemedText variant="title3">{draft.title.trim()}</ThemedText>
                  <ThemedText variant="footnote" color="textSecondary">
                    {categoryLabel}
                  </ThemedText>
                  <View style={[styles.previewRow, { borderTopColor: theme.separator }]}>
                    <AppIcon name="calendar" size={16} tintColor={theme.text} />
                    <ThemedText variant="subhead" style={styles.flex}>
                      {formatHangoutSummary(draft)}
                    </ThemedText>
                  </View>
                  <View style={styles.previewRowPlain}>
                    <AppIcon name="location" size={16} tintColor={theme.text} />
                    <View style={styles.flex}>
                      <ThemedText variant="subhead">{draft.meetingPointName}</ThemedText>
                      <ThemedText variant="caption1" color="textSecondary">
                        {draft.meetingPointAddress || draft.meetingPointCity}
                      </ThemedText>
                    </View>
                  </View>
                  <View style={styles.previewRowPlain}>
                    <AppIcon name="person.2" size={16} tintColor={theme.text} />
                    <ThemedText variant="subhead" style={styles.flex}>
                      Up to {draft.capacity} people ·{' '}
                      {draft.approvalMode === 'auto' ? 'Auto-join' : 'Host approval'}
                    </ThemedText>
                  </View>
                  {draft.description.trim() ? (
                    <ThemedText variant="footnote" color="textSecondary">
                      {draft.description.trim()}
                    </ThemedText>
                  ) : null}
                </View>
              </SurfaceCard>
            </View>
          ) : null}

          {error ? <Banner tone="error" message={error} /> : null}
        </ScrollView>

        <View style={[styles.footer, { borderTopColor: theme.separator }]}>
          {step < TOTAL_STEPS ? (
            <PillButton label="Continue" fullWidth onPress={handleNext} />
          ) : (
            <PillButton
              label="Publish hangout"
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
  safe: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  headerBtn: {
    width: TouchTarget.min,
    height: TouchTarget.min,
    alignItems: 'center',
    justifyContent: 'center',
  },
  discardBtn: {
    minHeight: TouchTarget.min,
    paddingHorizontal: Spacing.two,
    justifyContent: 'center',
  },
  content: {
    paddingHorizontal: Spacing.six,
    paddingTop: Spacing.two,
    paddingBottom: Spacing.six,
    gap: Spacing.five,
  },
  progressRow: {
    gap: Spacing.one,
  },
  section: {
    gap: Spacing.four,
  },
  headingBlock: {
    gap: Spacing.one,
  },
  fieldGroup: {
    gap: Spacing.two,
  },
  label: {
    fontWeight: '600',
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  coverPreview: {
    width: '100%',
    aspectRatio: 4 / 3,
    borderRadius: Radii.lg,
    overflow: 'hidden',
    position: 'relative',
  },
  coverImage: {
    width: '100%',
    height: '100%',
  },
  coverActions: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  inlineLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 32,
  },
  underlineLink: {
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  dateStrip: {
    gap: Spacing.two,
    paddingVertical: 2,
  },
  dateCard: {
    width: 68,
    paddingVertical: Spacing.three,
    borderRadius: Radii.lg,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
  },
  dateWeekday: {
    fontWeight: '500',
  },
  timePairCard: {
    flexDirection: 'row',
    borderRadius: Radii.md,
    borderWidth: 1,
    overflow: 'hidden',
  },
  timeHalf: {
    flex: 1,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.three,
    gap: 2,
    borderRightWidth: StyleSheet.hairlineWidth,
    borderRightColor: 'transparent',
  },
  timePickerCard: {
    padding: Spacing.four,
    gap: Spacing.three,
  },
  timePickerRow: {
    gap: Spacing.two,
  },
  timePickerSplit: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.three,
  },
  smallGap: {
    marginBottom: Spacing.one,
  },
  periodToggle: {
    flexDirection: 'row',
    gap: Spacing.one,
  },
  periodBtn: {
    minWidth: 44,
    minHeight: 36,
    borderRadius: Radii.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.two,
  },
  bold: {
    fontWeight: '600',
  },
  radioCard: {
    borderRadius: Radii.lg,
    padding: Spacing.four,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  radioDot: {
    width: 22,
    height: 22,
    borderRadius: Radii.pill,
  },
  previewCard: {
    padding: 0,
    overflow: 'hidden',
  },
  previewBody: {
    padding: Spacing.four,
    gap: Spacing.two + 2,
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two + 2,
    paddingTop: Spacing.three,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  previewRowPlain: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.two + 2,
  },
  footer: {
    paddingHorizontal: Spacing.six,
    paddingVertical: Spacing.four,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
