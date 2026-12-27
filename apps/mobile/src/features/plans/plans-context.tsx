import {
  createHangoutSchema,
  createTripSchema,
  type ParticipationStatus,
} from '@mingo/shared';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';

import { useAuth } from '@/features/auth/auth-context';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';

import {
  buildHangoutWindow,
  buildInitialPreviewPlans,
  buildTripWindow,
  createEmptyHangoutDraft,
  createEmptyTripDraft,
  fetchPlansRemote,
  getConfirmedCount,
  uploadPlanCoverIfNeeded,
  type HangoutDraft,
  type PlanRecord,
  type TripDraft,
  type TripItineraryItem,
} from './plans-service';

const PLANS_STORAGE_KEY = 'mingo.plans.preview.v1';
const DRAFT_STORAGE_KEY = 'mingo.hangout.draft.v1';
const TRIP_DRAFT_STORAGE_KEY = 'mingo.trip.draft.v1';
const SAVED_STORAGE_KEY = 'mingo.plans.saved.v1';

interface ActionResult<T = void> {
  ok: boolean;
  data?: T;
  error?: string;
}

interface PlansContextValue {
  plans: PlanRecord[];
  savedIds: string[];
  hangoutDraft: HangoutDraft;
  draftSavedAt: string | null;
  hasActiveDraft: boolean;
  tripDraft: TripDraft;
  tripDraftSavedAt: string | null;
  hasActiveTripDraft: boolean;
  loading: boolean;
  refreshPlans: () => Promise<void>;
  getPlanById: (id: string) => PlanRecord | undefined;
  toggleSavePlan: (id: string) => void;
  updateHangoutDraft: (patch: Partial<HangoutDraft>) => void;
  resetHangoutDraft: () => void;
  updateTripDraft: (patch: Partial<TripDraft>) => void;
  resetTripDraft: () => void;
  publishHangout: (
    draftOverride?: HangoutDraft,
    targetGroupId?: string | null
  ) => Promise<ActionResult<PlanRecord>>;
  publishTrip: (
    draftOverride?: TripDraft,
    targetGroupId?: string | null
  ) => Promise<ActionResult<PlanRecord>>;
  addItineraryItem: (
    planId: string,
    item: Omit<TripItineraryItem, 'id' | 'position'>
  ) => Promise<ActionResult<TripItineraryItem>>;
  deleteItineraryItem: (planId: string, itemId: string) => Promise<ActionResult>;
  joinOrRequestPlan: (planId: string) => Promise<ActionResult<ParticipationStatus>>;
  leaveOrWithdrawPlan: (planId: string) => Promise<ActionResult<ParticipationStatus>>;
  reviewParticipant: (
    planId: string,
    participantUserId: string,
    decision: 'approve' | 'reject' | 'remove'
  ) => Promise<ActionResult<ParticipationStatus>>;
  cancelPlan: (planId: string) => Promise<ActionResult>;
}

const PlansContext = createContext<PlansContextValue | null>(null);

export function PlansProvider({ children }: { children: ReactNode }) {
  const { userId, draft: profileDraft } = useAuth();
  const effectiveUserId = userId ?? 'preview-user';

  const [plans, setPlans] = useState<PlanRecord[]>(() =>
    isSupabaseConfigured ? [] : buildInitialPreviewPlans()
  );
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [hangoutDraft, setHangoutDraft] = useState<HangoutDraft>(() =>
    createEmptyHangoutDraft(profileDraft.city)
  );
  const [draftSavedAt, setDraftSavedAt] = useState<string | null>(null);
  const [tripDraft, setTripDraft] = useState<TripDraft>(() =>
    createEmptyTripDraft(profileDraft.city)
  );
  const [tripDraftSavedAt, setTripDraftSavedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const persistPreviewPlans = useCallback((next: PlanRecord[]) => {
    if (!isSupabaseConfigured) {
      AsyncStorage.setItem(PLANS_STORAGE_KEY, JSON.stringify(next)).catch(() => {});
    }
  }, []);

  const refreshPlans = useCallback(async () => {
    if (!isSupabaseConfigured) return;
    setLoading(true);
    try {
      const remote = await fetchPlansRemote();
      setPlans(remote);
    } finally {
      setLoading(false);
    }
  }, []);

  // Hydrate saved IDs, hangout draft, trip draft, and preview plans
  useEffect(() => {
    let active = true;
    async function hydrate() {
      try {
        const [savedRaw, draftRaw, tripDraftRaw, plansRaw] = await Promise.all([
          AsyncStorage.getItem(SAVED_STORAGE_KEY),
          AsyncStorage.getItem(DRAFT_STORAGE_KEY),
          AsyncStorage.getItem(TRIP_DRAFT_STORAGE_KEY),
          isSupabaseConfigured ? Promise.resolve(null) : AsyncStorage.getItem(PLANS_STORAGE_KEY),
        ]);
        if (!active) return;

        if (savedRaw) {
          const parsed = JSON.parse(savedRaw);
          if (Array.isArray(parsed)) setSavedIds(parsed);
        }
        if (draftRaw) {
          const parsed = JSON.parse(draftRaw) as HangoutDraft;
          if (parsed && typeof parsed.title === 'string') {
            setHangoutDraft({
              ...createEmptyHangoutDraft(profileDraft.city),
              ...parsed,
            });
            setDraftSavedAt(parsed.updatedAt ?? null);
          }
        }
        if (tripDraftRaw) {
          const parsed = JSON.parse(tripDraftRaw) as TripDraft;
          if (parsed && typeof parsed.title === 'string') {
            setTripDraft({
              ...createEmptyTripDraft(profileDraft.city),
              ...parsed,
            });
            setTripDraftSavedAt(parsed.updatedAt ?? null);
          }
        }
        if (!isSupabaseConfigured && plansRaw) {
          const parsed = JSON.parse(plansRaw) as PlanRecord[];
          if (Array.isArray(parsed) && parsed.length > 0) {
            setPlans(parsed);
          }
        }
      } catch {
        // Ignore storage read errors in preview mode
      }
    }
    hydrate();
    return () => {
      active = false;
    };
  }, [profileDraft.city]);

  useEffect(() => {
    if (isSupabaseConfigured && userId) {
      refreshPlans();
    }
  }, [userId, refreshPlans]);

  const updateHangoutDraft = useCallback((patch: Partial<HangoutDraft>) => {
    setHangoutDraft((prev) => {
      const next: HangoutDraft = {
        ...prev,
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      setDraftSavedAt(next.updatedAt);
      AsyncStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const resetHangoutDraft = useCallback(() => {
    const empty = createEmptyHangoutDraft(profileDraft.city);
    setHangoutDraft(empty);
    setDraftSavedAt(null);
    AsyncStorage.removeItem(DRAFT_STORAGE_KEY).catch(() => {});
  }, [profileDraft.city]);

  const updateTripDraft = useCallback((patch: Partial<TripDraft>) => {
    setTripDraft((prev) => {
      const next: TripDraft = {
        ...prev,
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      setTripDraftSavedAt(next.updatedAt);
      AsyncStorage.setItem(TRIP_DRAFT_STORAGE_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const resetTripDraft = useCallback(() => {
    const empty = createEmptyTripDraft(profileDraft.city);
    setTripDraft(empty);
    setTripDraftSavedAt(null);
    AsyncStorage.removeItem(TRIP_DRAFT_STORAGE_KEY).catch(() => {});
  }, [profileDraft.city]);

  const toggleSavePlan = useCallback((id: string) => {
    setSavedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id];
      AsyncStorage.setItem(SAVED_STORAGE_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const getPlanById = useCallback(
    (id: string) => plans.find((p) => p.id === id),
    [plans]
  );

  const publishHangout = useCallback(
    async (
      draftOverride?: HangoutDraft,
      targetGroupId?: string | null
    ): Promise<ActionResult<PlanRecord>> => {
      const d = draftOverride ?? hangoutDraft;
      const { startAt, endAt } = buildHangoutWindow(d);

      const validation = createHangoutSchema.safeParse({
        title: d.title,
        description: d.description.trim() || null,
        category: d.category,
        cover_url: d.coverUri && d.coverUri.startsWith('http') ? d.coverUri : null,
        meeting_point_name: d.meetingPointName,
        meeting_point_address: d.meetingPointAddress.trim() || null,
        meeting_point_city: d.meetingPointCity,
        meeting_point_lat: d.meetingPointLat,
        meeting_point_lng: d.meetingPointLng,
        instructions: d.instructions.trim() || null,
        start_at: startAt,
        end_at: endAt,
        visibility: d.visibility,
        approval_mode: d.approvalMode,
        capacity: d.capacity,
      });

      if (!validation.success) {
        return {
          ok: false,
          error: validation.error.issues[0]?.message ?? 'Please check your hangout details.',
        };
      }

      if (!isSupabaseConfigured || !supabase || !userId) {
        const now = new Date().toISOString();
        const created: PlanRecord = {
          id: `preview-hangout-${Date.now()}`,
          groupId: targetGroupId || `grp-preview-${Date.now()}`,
          type: 'hangout',
          hostId: effectiveUserId,
          hostName: profileDraft.name.trim() || 'MinGo member',
          hostUsername: profileDraft.username || 'member',
          title: validation.data.title,
          description: validation.data.description ?? null,
          category: validation.data.category,
          coverUrl: d.coverUri,
          coverPreset: d.coverPreset,
          meetingPointName: validation.data.meeting_point_name,
          meetingPointAddress: validation.data.meeting_point_address ?? null,
          meetingPointCity: validation.data.meeting_point_city,
          meetingPointLat: validation.data.meeting_point_lat ?? null,
          meetingPointLng: validation.data.meeting_point_lng ?? null,
          instructions: validation.data.instructions ?? null,
          startAt: validation.data.start_at,
          endAt: validation.data.end_at,
          visibility: validation.data.visibility,
          approvalMode: validation.data.approval_mode,
          capacity: validation.data.capacity,
          status: 'published',
          participants: [
            {
              userId: effectiveUserId,
              name: profileDraft.name.trim() || 'MinGo member',
              username: profileDraft.username || 'member',
              avatarUrl: profileDraft.avatarUri,
              status: 'confirmed',
              updatedAt: now,
            },
          ],
          createdAt: now,
        };

        setPlans((prev) => {
          const next = [created, ...prev];
          persistPreviewPlans(next);
          return next;
        });
        resetHangoutDraft();
        return { ok: true, data: created };
      }

      try {
        const uploadedCover = await uploadPlanCoverIfNeeded(userId, d.coverUri);
        const { data: inserted, error: insertError } = await supabase
          .from('plans')
          .insert({
            type: 'hangout',
            host_id: userId,
            group_id: targetGroupId || null,
            title: validation.data.title,
            description: validation.data.description ?? null,
            category: validation.data.category,
            cover_url: uploadedCover,
            meeting_point_name: validation.data.meeting_point_name,
            meeting_point_address: validation.data.meeting_point_address ?? null,
            meeting_point_city: validation.data.meeting_point_city,
            meeting_point_lat: validation.data.meeting_point_lat ?? null,
            meeting_point_lng: validation.data.meeting_point_lng ?? null,
            instructions: validation.data.instructions ?? null,
            start_at: validation.data.start_at,
            end_at: validation.data.end_at,
            visibility: validation.data.visibility,
            approval_mode: validation.data.approval_mode,
            capacity: validation.data.capacity,
            status: 'draft',
          })
          .select('id')
          .single();

        if (insertError || !inserted) {
          return { ok: false, error: insertError?.message ?? 'Could not save hangout draft.' };
        }

        const { error: publishError } = await supabase.rpc('publish_plan', {
          p_plan_id: inserted.id,
        });
        if (publishError) {
          return { ok: false, error: publishError.message };
        }

        await refreshPlans();
        resetHangoutDraft();

        const refreshed = (await fetchPlansRemote()).find((p) => p.id === inserted.id);
        return { ok: true, data: refreshed };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Unable to publish hangout.',
        };
      }
    },
    [
      hangoutDraft,
      userId,
      effectiveUserId,
      profileDraft.name,
      profileDraft.username,
      profileDraft.avatarUri,
      persistPreviewPlans,
      resetHangoutDraft,
      refreshPlans,
    ]
  );

  const joinOrRequestPlan = useCallback(
    async (planId: string): Promise<ActionResult<ParticipationStatus>> => {
      const target = plans.find((p) => p.id === planId);
      if (!target) return { ok: false, error: 'Plan not found.' };

      if (!isSupabaseConfigured || !supabase || !userId) {
        const existing = target.participants.find((p) => p.userId === effectiveUserId);
        if (existing?.status === 'confirmed') return { ok: true, data: 'confirmed' };
        if (existing?.status === 'removed') {
          return { ok: false, error: 'You were removed from this plan.' };
        }

        let nextStatus: ParticipationStatus;
        if (target.approvalMode === 'auto' || existing?.status === 'invited') {
          if (getConfirmedCount(target) >= target.capacity) {
            return { ok: false, error: 'This plan is full.' };
          }
          nextStatus = 'confirmed';
        } else {
          nextStatus = 'pending';
        }

        const now = new Date().toISOString();
        setPlans((prev) => {
          const next = prev.map((p) => {
            if (p.id !== planId) return p;
            const others = p.participants.filter((x) => x.userId !== effectiveUserId);
            return {
              ...p,
              participants: [
                ...others,
                {
                  userId: effectiveUserId,
                  name: profileDraft.name.trim() || 'MinGo member',
                  username: profileDraft.username || 'member',
                  avatarUrl: profileDraft.avatarUri,
                  status: nextStatus,
                  updatedAt: now,
                },
              ],
            };
          });
          persistPreviewPlans(next);
          return next;
        });

        return { ok: true, data: nextStatus };
      }

      const { data, error } = await supabase.rpc('join_or_request_plan', {
        p_plan_id: planId,
      });
      if (error) return { ok: false, error: error.message };
      await refreshPlans();
      return { ok: true, data: data as ParticipationStatus };
    },
    [
      plans,
      userId,
      effectiveUserId,
      profileDraft.name,
      profileDraft.username,
      profileDraft.avatarUri,
      persistPreviewPlans,
      refreshPlans,
    ]
  );

  const leaveOrWithdrawPlan = useCallback(
    async (planId: string): Promise<ActionResult<ParticipationStatus>> => {
      if (!isSupabaseConfigured || !supabase || !userId) {
        const now = new Date().toISOString();
        setPlans((prev) => {
          const next = prev.map((p) => {
            if (p.id !== planId) return p;
            return {
              ...p,
              participants: p.participants.map((x) =>
                x.userId === effectiveUserId
                  ? { ...x, status: 'left' as const, updatedAt: now }
                  : x
              ),
            };
          });
          persistPreviewPlans(next);
          return next;
        });
        return { ok: true, data: 'left' };
      }

      const { data, error } = await supabase.rpc('leave_plan', { p_plan_id: planId });
      if (error) return { ok: false, error: error.message };
      await refreshPlans();
      return { ok: true, data: data as ParticipationStatus };
    },
    [userId, effectiveUserId, persistPreviewPlans, refreshPlans]
  );

  const reviewParticipant = useCallback(
    async (
      planId: string,
      participantUserId: string,
      decision: 'approve' | 'reject' | 'remove'
    ): Promise<ActionResult<ParticipationStatus>> => {
      const target = plans.find((p) => p.id === planId);
      if (!target) return { ok: false, error: 'Plan not found.' };

      if (!isSupabaseConfigured || !supabase || !userId) {
        if (decision === 'approve' && getConfirmedCount(target) >= target.capacity) {
          return { ok: false, error: 'This plan is already at full capacity.' };
        }
        const nextStatus: ParticipationStatus =
          decision === 'approve'
            ? 'confirmed'
            : decision === 'reject'
              ? 'rejected'
              : 'removed';
        const now = new Date().toISOString();
        setPlans((prev) => {
          const next = prev.map((p) => {
            if (p.id !== planId) return p;
            return {
              ...p,
              participants: p.participants.map((x) =>
                x.userId === participantUserId
                  ? { ...x, status: nextStatus, updatedAt: now }
                  : x
              ),
            };
          });
          persistPreviewPlans(next);
          return next;
        });
        return { ok: true, data: nextStatus };
      }

      const { data, error } = await supabase.rpc('review_plan_participant', {
        p_plan_id: planId,
        p_user_id: participantUserId,
        p_decision: decision,
      });
      if (error) return { ok: false, error: error.message };
      await refreshPlans();
      return { ok: true, data: data as ParticipationStatus };
    },
    [plans, userId, persistPreviewPlans, refreshPlans]
  );

  const cancelPlan = useCallback(
    async (planId: string): Promise<ActionResult> => {
      if (!isSupabaseConfigured || !supabase || !userId) {
        setPlans((prev) => {
          const next = prev.map((p) =>
            p.id === planId ? { ...p, status: 'cancelled' as const } : p
          );
          persistPreviewPlans(next);
          return next;
        });
        return { ok: true };
      }

      const { error } = await supabase.rpc('cancel_plan', { p_plan_id: planId });
      if (error) return { ok: false, error: error.message };
      await refreshPlans();
      return { ok: true };
    },
    [userId, persistPreviewPlans, refreshPlans]
  );

  const publishTrip = useCallback(
    async (
      draftOverride?: TripDraft,
      targetGroupId?: string | null
    ): Promise<ActionResult<PlanRecord>> => {
      const d = draftOverride ?? tripDraft;
      const { startAt, endAt } = buildTripWindow(d);
      const validation = createTripSchema.safeParse({
        title: d.title,
        description: d.description.trim() || null,
        category: d.category,
        cover_url: d.coverUri && d.coverUri.startsWith('http') ? d.coverUri : null,
        meeting_point_name: d.meetingPointName,
        meeting_point_address: d.meetingPointAddress.trim() || null,
        meeting_point_city: d.meetingPointCity,
        meeting_point_lat: d.meetingPointLat,
        meeting_point_lng: d.meetingPointLng,
        instructions: d.instructions.trim() || null,
        travel_type: d.travelType,
        destinations: d.destinations.map((dest, idx) => ({
          position: idx,
          name: dest.name,
          city: dest.city ?? null,
          lat: dest.lat ?? null,
          lng: dest.lng ?? null,
        })),
        itinerary: d.itinerary.map((it, idx) => ({
          day_number: it.dayNumber,
          start_time: it.startTime ?? null,
          activity: it.activity,
          place_name: it.placeName ?? null,
          notes: it.notes ?? null,
          position: idx,
        })),
        start_at: startAt,
        end_at: endAt,
        visibility: d.visibility,
        approval_mode: d.approvalMode,
        capacity: d.capacity,
      });

      if (!validation.success) {
        return {
          ok: false,
          error: validation.error.issues[0]?.message ?? 'Please check your trip details.',
        };
      }

      if (!isSupabaseConfigured || !supabase || !userId) {
        const now = new Date().toISOString();
        const created: PlanRecord = {
          id: `preview-trip-${Date.now()}`,
          groupId: targetGroupId || `grp-preview-${Date.now()}`,
          type: 'trip',
          hostId: effectiveUserId,
          hostName: profileDraft.name.trim() || 'MinGo member',
          hostUsername: profileDraft.username || 'member',
          title: validation.data.title,
          description: validation.data.description ?? null,
          category: validation.data.category,
          coverUrl: d.coverUri,
          coverPreset: d.coverPreset,
          meetingPointName: validation.data.meeting_point_name,
          meetingPointAddress: validation.data.meeting_point_address ?? null,
          meetingPointCity: validation.data.meeting_point_city,
          meetingPointLat: validation.data.meeting_point_lat ?? null,
          meetingPointLng: validation.data.meeting_point_lng ?? null,
          instructions: validation.data.instructions ?? null,
          travelType: validation.data.travel_type,
          destinations: d.destinations.map((dest, idx) => ({ ...dest, position: idx })),
          itinerary: d.itinerary.map((it, idx) => ({ ...it, position: idx })),
          startAt: validation.data.start_at,
          endAt: validation.data.end_at,
          visibility: validation.data.visibility,
          approvalMode: validation.data.approval_mode,
          capacity: validation.data.capacity,
          status: 'published',
          participants: [
            {
              userId: effectiveUserId,
              name: profileDraft.name.trim() || 'MinGo member',
              username: profileDraft.username || 'member',
              avatarUrl: profileDraft.avatarUri,
              status: 'confirmed',
              updatedAt: now,
            },
            ...d.invitedUserIds
              .filter((uid) => uid !== effectiveUserId)
              .map((uid) => ({
                userId: uid,
                name: 'Invited member',
                username: 'invited',
                avatarUrl: null,
                status: 'invited' as const,
                updatedAt: now,
              })),
          ],
          createdAt: now,
        };

        setPlans((prev) => {
          const next = [created, ...prev];
          persistPreviewPlans(next);
          return next;
        });
        resetTripDraft();
        return { ok: true, data: created };
      }

      try {
        const uploadedCover = await uploadPlanCoverIfNeeded(userId, d.coverUri);
        const { data: inserted, error: insertError } = await supabase
          .from('plans')
          .insert({
            type: 'trip',
            host_id: userId,
            group_id: targetGroupId || null,
            title: validation.data.title,
            description: validation.data.description ?? null,
            category: validation.data.category,
            cover_url: uploadedCover,
            meeting_point_name: validation.data.meeting_point_name,
            meeting_point_address: validation.data.meeting_point_address ?? null,
            meeting_point_city: validation.data.meeting_point_city,
            meeting_point_lat: validation.data.meeting_point_lat ?? null,
            meeting_point_lng: validation.data.meeting_point_lng ?? null,
            instructions: validation.data.instructions ?? null,
            travel_type: validation.data.travel_type,
            start_at: validation.data.start_at,
            end_at: validation.data.end_at,
            visibility: validation.data.visibility,
            approval_mode: validation.data.approval_mode,
            capacity: validation.data.capacity,
            status: 'draft',
          })
          .select('id')
          .single();

        if (insertError || !inserted) {
          return { ok: false, error: insertError?.message ?? 'Could not save trip draft.' };
        }

        if (validation.data.destinations.length > 0) {
          const { error: destError } = await supabase.from('trip_destinations').insert(
            validation.data.destinations.map((dest, idx) => ({
              plan_id: inserted.id,
              position: idx,
              name: dest.name,
              city: dest.city ?? null,
              lat: dest.lat ?? null,
              lng: dest.lng ?? null,
            }))
          );
          if (destError) return { ok: false, error: destError.message };
        }

        if (validation.data.itinerary.length > 0) {
          const { error: itError } = await supabase.from('trip_itinerary_items').insert(
            validation.data.itinerary.map((it, idx) => ({
              plan_id: inserted.id,
              day_number: it.day_number,
              start_time: it.start_time ?? null,
              activity: it.activity,
              place_name: it.place_name ?? null,
              notes: it.notes ?? null,
              position: idx,
            }))
          );
          if (itError) return { ok: false, error: itError.message };
        }

        const { error: publishError } = await supabase.rpc('publish_plan', {
          p_plan_id: inserted.id,
        });
        if (publishError) return { ok: false, error: publishError.message };

        if (d.invitedUserIds.length > 0) {
          await Promise.all(
            d.invitedUserIds.map((inviteeId) =>
              supabase!.rpc('invite_to_plan', {
                p_plan_id: inserted.id,
                p_user_id: inviteeId,
              })
            )
          );
        }

        await refreshPlans();
        resetTripDraft();

        const refreshed = (await fetchPlansRemote()).find((p) => p.id === inserted.id);
        return { ok: true, data: refreshed };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Unable to publish trip.',
        };
      }
    },
    [
      tripDraft,
      userId,
      effectiveUserId,
      profileDraft.name,
      profileDraft.username,
      profileDraft.avatarUri,
      persistPreviewPlans,
      resetTripDraft,
      refreshPlans,
    ]
  );

  const addItineraryItem = useCallback(
    async (
      planId: string,
      item: Omit<TripItineraryItem, 'id' | 'position'>
    ): Promise<ActionResult<TripItineraryItem>> => {
      const target = plans.find((p) => p.id === planId);
      if (!target) return { ok: false, error: 'Trip not found.' };
      if (target.hostId !== effectiveUserId) {
        return { ok: false, error: 'Only the trip host can edit the itinerary.' };
      }
      if (item.activity.trim().length < 2) {
        return { ok: false, error: 'Enter an activity name.' };
      }

      if (!isSupabaseConfigured || !supabase || !userId) {
        const current = target.itinerary ?? [];
        const dayItems = current.filter((x) => x.dayNumber === item.dayNumber);
        const created: TripItineraryItem = {
          id: `it-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          dayNumber: item.dayNumber,
          startTime: item.startTime?.trim() || null,
          activity: item.activity.trim(),
          placeName: item.placeName?.trim() || null,
          notes: item.notes?.trim() || null,
          position: dayItems.length,
        };
        setPlans((prev) => {
          const next = prev.map((p) =>
            p.id === planId
              ? {
                  ...p,
                  itinerary: [...(p.itinerary ?? []), created].sort(
                    (a, b) => a.dayNumber - b.dayNumber || a.position - b.position
                  ),
                }
              : p
          );
          persistPreviewPlans(next);
          return next;
        });
        return { ok: true, data: created };
      }

      const { data, error } = await supabase.rpc('add_trip_itinerary_item', {
        p_plan_id: planId,
        p_day_number: item.dayNumber,
        p_start_time: item.startTime?.trim() || null,
        p_activity: item.activity.trim(),
        p_place_name: item.placeName?.trim() || null,
        p_notes: item.notes?.trim() || null,
      });
      if (error || !data) {
        return { ok: false, error: error?.message ?? 'Could not add itinerary item.' };
      }
      await refreshPlans();
      return {
        ok: true,
        data: {
          id: data.id,
          dayNumber: data.day_number,
          startTime: data.start_time ?? null,
          activity: data.activity,
          placeName: data.place_name ?? null,
          notes: data.notes ?? null,
          position: data.position,
        },
      };
    },
    [plans, effectiveUserId, userId, persistPreviewPlans, refreshPlans]
  );

  const deleteItineraryItem = useCallback(
    async (planId: string, itemId: string): Promise<ActionResult> => {
      const target = plans.find((p) => p.id === planId);
      if (!target) return { ok: false, error: 'Trip not found.' };
      if (target.hostId !== effectiveUserId) {
        return { ok: false, error: 'Only the trip host can edit the itinerary.' };
      }

      if (!isSupabaseConfigured || !supabase || !userId) {
        setPlans((prev) => {
          const next = prev.map((p) =>
            p.id === planId
              ? { ...p, itinerary: (p.itinerary ?? []).filter((it) => it.id !== itemId) }
              : p
          );
          persistPreviewPlans(next);
          return next;
        });
        return { ok: true };
      }

      const { error } = await supabase.rpc('delete_trip_itinerary_item', {
        p_item_id: itemId,
      });
      if (error) return { ok: false, error: error.message };
      await refreshPlans();
      return { ok: true };
    },
    [plans, effectiveUserId, userId, persistPreviewPlans, refreshPlans]
  );

  const hasActiveDraft = Boolean(
    hangoutDraft.title.trim().length > 0 ||
      hangoutDraft.meetingPointName.trim().length > 0 ||
      hangoutDraft.description.trim().length > 0
  );

  const hasActiveTripDraft = Boolean(
    tripDraft.title.trim().length > 0 ||
      tripDraft.destinations.length > 0 ||
      tripDraft.meetingPointName.trim().length > 0 ||
      tripDraft.itinerary.length > 0
  );

  return (
    <PlansContext.Provider
      value={{
        plans,
        savedIds,
        hangoutDraft,
        draftSavedAt,
        hasActiveDraft,
        tripDraft,
        tripDraftSavedAt,
        hasActiveTripDraft,
        loading,
        refreshPlans,
        getPlanById,
        toggleSavePlan,
        updateHangoutDraft,
        resetHangoutDraft,
        updateTripDraft,
        resetTripDraft,
        publishHangout,
        publishTrip,
        addItineraryItem,
        deleteItineraryItem,
        joinOrRequestPlan,
        leaveOrWithdrawPlan,
        reviewParticipant,
        cancelPlan,
      }}>
      {children}
    </PlansContext.Provider>
  );
}

export function usePlans() {
  const ctx = useContext(PlansContext);
  if (!ctx) {
    throw new Error('usePlans must be used within PlansProvider');
  }
  return ctx;
}
