import type {
  ParticipationStatus,
  PlanApprovalMode,
  PlanCategoryId,
  PlanStatus,
  PlanType,
  PlanVisibility,
  TravelType,
} from '@mingo/shared';
import type { ImageProps } from 'expo-image';

import { isSupabaseConfigured, supabase } from '@/lib/supabase';

export interface PlanParticipantItem {
  userId: string;
  name: string;
  username: string;
  avatarUrl: string | null;
  status: ParticipationStatus;
  updatedAt: string;
}

export interface PlaceSuggestion {
  placeId: string;
  name: string;
  address: string;
  city: string | null;
  lat: number | null;
  lng: number | null;
}

export interface TripDestination {
  id: string;
  position: number;
  name: string;
  city: string | null;
  lat: number | null;
  lng: number | null;
}

export interface TripItineraryItem {
  id: string;
  dayNumber: number;
  startTime: string | null;
  activity: string;
  placeName: string | null;
  notes: string | null;
  position: number;
}

export interface PlanRecord {
  id: string;
  groupId: string | null;
  type: PlanType;
  hostId: string;
  hostName: string;
  hostUsername: string;
  title: string;
  description: string | null;
  category: PlanCategoryId;
  coverUrl: string | null;
  /** Local fallback image key used in preview mode */
  coverPreset?: 'cafe' | 'hills';
  meetingPointName: string;
  meetingPointAddress: string | null;
  meetingPointCity: string;
  meetingPointLat: number | null;
  meetingPointLng: number | null;
  instructions: string | null;
  travelType?: TravelType | null;
  destinations?: TripDestination[];
  itinerary?: TripItineraryItem[];
  startAt: string;
  endAt: string;
  visibility: PlanVisibility;
  approvalMode: PlanApprovalMode;
  capacity: number;
  status: PlanStatus;
  participants: PlanParticipantItem[];
  createdAt: string;
}

/**
 * Hangout draft persisted automatically in AsyncStorage.
 * Intentionally excludes any budget or ID-verification fields per owner decisions.
 */
export interface HangoutDraft {
  title: string;
  description: string;
  category: PlanCategoryId;
  coverUri: string | null;
  coverPreset: 'cafe' | 'hills';
  meetingPointName: string;
  meetingPointAddress: string;
  meetingPointCity: string;
  meetingPointLat: number | null;
  meetingPointLng: number | null;
  instructions: string;
  /** Local YYYY-MM-DD date string (e.g. '2026-12-28') */
  dateIso: string;
  /** Legacy fallback offset kept compatible with older drafts */
  dayOffset: number;
  /** 24-hour HH:mm string (e.g. '09:30') */
  startTime: string;
  /** 24-hour HH:mm string (e.g. '11:30') */
  endTime: string;
  /** Legacy fields kept for backwards compatibility with older saved drafts */
  durationMinutes?: number;
  durationHours?: number;
  visibility: PlanVisibility;
  approvalMode: PlanApprovalMode;
  capacity: number;
  updatedAt: string;
}

/**
 * Trip draft persisted automatically in AsyncStorage.
 * Intentionally excludes any budget or ID-verification fields per owner decisions.
 */
export interface TripDraft {
  title: string;
  description: string;
  category: PlanCategoryId;
  travelType: TravelType;
  coverUri: string | null;
  coverPreset: 'cafe' | 'hills';
  destinations: TripDestination[];
  startDateIso: string;
  endDateIso: string;
  meetingPointName: string;
  meetingPointAddress: string;
  meetingPointCity: string;
  meetingPointLat: number | null;
  meetingPointLng: number | null;
  instructions: string;
  itinerary: TripItineraryItem[];
  visibility: PlanVisibility;
  approvalMode: PlanApprovalMode;
  capacity: number;
  invitedUserIds: string[];
  updatedAt: string;
}

export function toLocalDateIso(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseLocalDateIso(dateIso: string): Date {
  const [y, m, d] = dateIso.split('-').map(Number);
  if (!y || !m || !d) return new Date();
  return new Date(y, m - 1, d, 0, 0, 0, 0);
}

export function formatTime12h(hhmm: string): string {
  const [hRaw, mRaw] = hhmm.split(':').map(Number);
  const h = Number.isFinite(hRaw) ? hRaw : 9;
  const m = Number.isFinite(mRaw) ? mRaw : 30;
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${period}`;
}

export function timeToMinutes(hhmm: string): number {
  const [hRaw, mRaw] = hhmm.split(':').map(Number);
  const h = Number.isFinite(hRaw) ? hRaw : 0;
  const m = Number.isFinite(mRaw) ? mRaw : 0;
  return h * 60 + m;
}

export function formatDurationLabel(minutes: number): string {
  if (minutes <= 0) return '0 min';
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hrs === 0) return `${mins} min`;
  if (mins === 0) return `${hrs} hr${hrs > 1 ? 's' : ''}`;
  return `${hrs} hr${hrs > 1 ? 's' : ''} ${mins} min`;
}

export function createEmptyHangoutDraft(defaultCity: string | null): HangoutDraft {
  const defaultDate = new Date();
  defaultDate.setDate(defaultDate.getDate() + 2);
  return {
    title: '',
    description: '',
    category: 'coffee',
    coverUri: null,
    coverPreset: 'cafe',
    meetingPointName: '',
    meetingPointAddress: '',
    meetingPointCity: defaultCity || 'Bengaluru',
    meetingPointLat: null,
    meetingPointLng: null,
    instructions: '',
    dateIso: toLocalDateIso(defaultDate),
    dayOffset: 2,
    startTime: '09:30',
    endTime: '11:30',
    visibility: 'public',
    approvalMode: 'auto',
    capacity: 8,
    updatedAt: new Date().toISOString(),
  };
}

export function buildHangoutWindow(draft: {
  dateIso?: string;
  dayOffset?: number;
  startTime: string;
  endTime?: string;
  durationMinutes?: number;
  durationHours?: number;
}): { startAt: string; endAt: string } {
  const [hStr, mStr] = draft.startTime.split(':');
  const start = draft.dateIso
    ? parseLocalDateIso(draft.dateIso)
    : (() => {
        const d = new Date();
        d.setDate(d.getDate() + Math.max(0, draft.dayOffset ?? 2));
        return d;
      })();
  start.setHours(
    Number.isFinite(Number(hStr)) ? Number(hStr) : 9,
    Number.isFinite(Number(mStr)) ? Number(mStr) : 30,
    0,
    0
  );

  let end: Date;
  if (draft.endTime) {
    const [ehStr, emStr] = draft.endTime.split(':');
    end = new Date(start);
    end.setHours(
      Number.isFinite(Number(ehStr)) ? Number(ehStr) : 11,
      Number.isFinite(Number(emStr)) ? Number(emStr) : 30,
      0,
      0
    );
  } else {
    const mins =
      draft.durationMinutes && draft.durationMinutes > 0
        ? draft.durationMinutes
        : Math.max(1, draft.durationHours ?? 2) * 60;
    end = new Date(start.getTime() + mins * 60 * 1000);
  }
  return { startAt: start.toISOString(), endAt: end.toISOString() };
}

export function formatHangoutSummary(draft: {
  dateIso?: string;
  dayOffset?: number;
  startTime: string;
  endTime?: string;
  durationMinutes?: number;
  durationHours?: number;
}): string {
  const { startAt, endAt } = buildHangoutWindow(draft);
  const start = new Date(startAt);
  const end = new Date(endAt);
  const dateLabel = start.toLocaleDateString('en-IN', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
  const startLabel = start.toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
  });
  const endLabel = end.toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
  });
  const diffMins = Math.round((end.getTime() - start.getTime()) / (1000 * 60));
  if (diffMins <= 0) {
    return `${dateLabel} · ${startLabel} – ${endLabel} (end must be after start)`;
  }
  return `${dateLabel} · ${startLabel} – ${endLabel} (${formatDurationLabel(diffMins)})`;
}

export function createEmptyTripDraft(defaultCity: string | null): TripDraft {
  const start = new Date();
  start.setDate(start.getDate() + 10);
  const end = new Date(start);
  end.setDate(end.getDate() + 2);
  return {
    title: '',
    description: '',
    category: 'weekend',
    travelType: 'road_trip',
    coverUri: null,
    coverPreset: 'hills',
    destinations: [],
    startDateIso: toLocalDateIso(start),
    endDateIso: toLocalDateIso(end),
    meetingPointName: '',
    meetingPointAddress: '',
    meetingPointCity: defaultCity || 'Bengaluru',
    meetingPointLat: null,
    meetingPointLng: null,
    instructions: '',
    itinerary: [],
    visibility: 'public',
    approvalMode: 'host',
    capacity: 6,
    invitedUserIds: [],
    updatedAt: new Date().toISOString(),
  };
}

export function buildTripWindow(draft: {
  startDateIso: string;
  endDateIso: string;
}): { startAt: string; endAt: string } {
  const start = parseLocalDateIso(draft.startDateIso);
  start.setHours(7, 0, 0, 0);
  const end = parseLocalDateIso(draft.endDateIso);
  end.setHours(20, 0, 0, 0);
  return { startAt: start.toISOString(), endAt: end.toISOString() };
}

export function getTripDayCount(startIsoOrDate: string, endIsoOrDate: string): number {
  const start = startIsoOrDate.includes('T')
    ? new Date(startIsoOrDate)
    : parseLocalDateIso(startIsoOrDate);
  const end = endIsoOrDate.includes('T')
    ? new Date(endIsoOrDate)
    : parseLocalDateIso(endIsoOrDate);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 1;
  const s = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  const e = new Date(end.getFullYear(), end.getMonth(), end.getDate());
  const diffDays = Math.round((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24));
  return Math.max(1, Math.min(60, diffDays + 1));
}

export function formatTripDateRange(startDateIso: string, endDateIso: string): string {
  const s = parseLocalDateIso(startDateIso);
  const e = parseLocalDateIso(endDateIso);
  const days = getTripDayCount(startDateIso, endDateIso);
  const sLbl = s.toLocaleDateString('en-IN', { weekday: 'short', month: 'short', day: 'numeric' });
  const eLbl = e.toLocaleDateString('en-IN', { weekday: 'short', month: 'short', day: 'numeric' });
  return `${sLbl} – ${eLbl} · ${days} day${days > 1 ? 's' : ''}`;
}

export function getPlanCoverSource(plan: Pick<PlanRecord, 'coverUrl' | 'coverPreset' | 'type'>): ImageProps['source'] {
  if (plan.coverUrl) return { uri: plan.coverUrl };
  if (plan.coverPreset === 'hills' || plan.type === 'trip') {
    return require('@/assets/images/trip_hills.jpg');
  }
  return require('@/assets/images/hangout_cafe.jpg');
}

export function formatPlanWhen(startIso: string, endIso: string): string {
  const start = new Date(startIso);
  const end = new Date(endIso);
  if (Number.isNaN(start.getTime())) return 'Date TBD';

  const diffDays = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
  const datePart = start.toLocaleDateString('en-IN', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
  const timePart = start.toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
  });

  if (diffDays >= 1) {
    const endDatePart = end.toLocaleDateString('en-IN', {
      month: 'short',
      day: 'numeric',
    });
    return `${datePart} – ${endDatePart} · ${diffDays + 1} days`;
  }
  return `${datePart} · ${timePart}`;
}

export function getConfirmedCount(plan: PlanRecord): number {
  return plan.participants.filter((p) => p.status === 'confirmed').length;
}

export function getPendingCount(plan: PlanRecord): number {
  return plan.participants.filter((p) => p.status === 'pending').length;
}

export function getMyParticipationStatus(
  plan: PlanRecord,
  userId: string | null
): ParticipationStatus | null {
  if (!userId) return null;
  const match = plan.participants.find((p) => p.userId === userId);
  return match?.status ?? null;
}

export const PREVIEW_PLACES: PlaceSuggestion[] = [
  {
    placeId: 'place-1',
    name: 'Third Wave Coffee, 12th Main',
    address: '12th Main Road, Indiranagar, Bengaluru',
    city: 'Bengaluru',
    lat: 12.9716,
    lng: 77.6412,
  },
  {
    placeId: 'place-2',
    name: 'Cubbon Park Bandstand',
    address: 'Kasturba Road, Sampangi Rama Nagar, Bengaluru',
    city: 'Bengaluru',
    lat: 12.9763,
    lng: 77.5929,
  },
  {
    placeId: 'place-3',
    name: 'Bandra Fort Amphitheatre',
    address: 'Byramji Jeejeebhoy Road, Bandra West, Mumbai',
    city: 'Mumbai',
    lat: 19.0422,
    lng: 72.8188,
  },
  {
    placeId: 'place-4',
    name: 'Subko Craft Coffee, Bandra',
    address: 'Chapel Road, Bandra West, Mumbai',
    city: 'Mumbai',
    lat: 19.0558,
    lng: 72.8286,
  },
  {
    placeId: 'place-5',
    name: 'Vetal Tekdi Trailhead',
    address: 'Senapati Bapat Road, Pune',
    city: 'Pune',
    lat: 18.5284,
    lng: 73.8132,
  },
  {
    placeId: 'place-6',
    name: 'Fort Kochi Beach Walkway',
    address: 'Princess Street, Fort Kochi, Kochi',
    city: 'Kochi',
    lat: 9.9675,
    lng: 76.2421,
  },
  {
    placeId: 'place-7',
    name: 'Lodhi Garden Main Gate',
    address: 'Lodhi Road, New Delhi',
    city: 'Delhi',
    lat: 28.5931,
    lng: 77.2197,
  },
  {
    placeId: 'place-8',
    name: 'Chapora Sunset Viewpoint',
    address: 'Chapora Fort Road, Vagator, Goa',
    city: 'Goa',
    lat: 15.6056,
    lng: 73.7365,
  },
];

function futureIso(daysFromNow: number, hour: number, durationHours: number): {
  startAt: string;
  endAt: string;
} {
  const s = new Date();
  s.setDate(s.getDate() + daysFromNow);
  s.setHours(hour, 30, 0, 0);
  const e = new Date(s.getTime() + durationHours * 60 * 60 * 1000);
  return { startAt: s.toISOString(), endAt: e.toISOString() };
}

export function buildInitialPreviewPlans(): PlanRecord[] {
  const p1 = futureIso(3, 9, 2);
  const p2 = futureIso(5, 6, 3);
  const p3 = futureIso(7, 17, 2);
  const trip = futureIso(14, 7, 72);
  const past = futureIso(-4, 16, 2);

  return [
    {
      id: 'preview-hangout-1',
      groupId: 'grp-preview-1',
      type: 'hangout',
      hostId: 'preview-1',
      hostName: 'Aanya Rao',
      hostUsername: 'aanya_explores',
      title: 'Coffee in Indiranagar',
      description:
        'Casual Saturday morning pour-over, sketching, and meeting fellow creatives. Bring a sketchbook or just good energy.',
      category: 'coffee',
      coverUrl: null,
      coverPreset: 'cafe',
      meetingPointName: 'Third Wave Coffee, 12th Main',
      meetingPointAddress: '12th Main Road, Indiranagar, Bengaluru',
      meetingPointCity: 'Bengaluru',
      meetingPointLat: 12.9716,
      meetingPointLng: 77.6412,
      instructions: 'Look for the long wooden table near the front window.',
      startAt: p1.startAt,
      endAt: p1.endAt,
      visibility: 'public',
      approvalMode: 'auto',
      capacity: 6,
      status: 'published',
      participants: [
        {
          userId: 'preview-1',
          name: 'Aanya Rao',
          username: 'aanya_explores',
          avatarUrl: null,
          status: 'confirmed',
          updatedAt: new Date().toISOString(),
        },
        {
          userId: 'preview-3',
          name: 'Diya Nair',
          username: 'diya_creates',
          avatarUrl: null,
          status: 'confirmed',
          updatedAt: new Date().toISOString(),
        },
      ],
      createdAt: new Date().toISOString(),
    },
    {
      id: 'preview-hangout-2',
      groupId: 'grp-preview-2',
      type: 'hangout',
      hostId: 'preview-4',
      hostName: 'Rohan Iyer',
      hostUsername: 'rohan_runs',
      title: 'Morning 5K & Filter Coffee',
      description:
        'Easy-paced community loop around Cubbon Park followed by South Indian filter coffee. All paces welcome.',
      category: 'sports',
      coverUrl: null,
      coverPreset: 'hills',
      meetingPointName: 'Cubbon Park Bandstand',
      meetingPointAddress: 'Kasturba Road, Bengaluru',
      meetingPointCity: 'Bengaluru',
      meetingPointLat: 12.9763,
      meetingPointLng: 77.5929,
      instructions: 'Warm-up starts 10 minutes after the meeting time near the north steps.',
      startAt: p2.startAt,
      endAt: p2.endAt,
      visibility: 'public',
      approvalMode: 'host',
      capacity: 10,
      status: 'published',
      participants: [
        {
          userId: 'preview-4',
          name: 'Rohan Iyer',
          username: 'rohan_runs',
          avatarUrl: null,
          status: 'confirmed',
          updatedAt: new Date().toISOString(),
        },
        {
          userId: 'preview-1',
          name: 'Aanya Rao',
          username: 'aanya_explores',
          avatarUrl: null,
          status: 'confirmed',
          updatedAt: new Date().toISOString(),
        },
      ],
      createdAt: new Date().toISOString(),
    },
    {
      id: 'preview-trip-1',
      groupId: 'grp-preview-3',
      type: 'trip',
      hostId: 'preview-2',
      hostName: 'Kabir Mehta',
      hostUsername: 'kabir_trips',
      title: 'Weekend drive to Coorg',
      description:
        'Small-group estate drive, misty sunrise hike, and relaxed homestay weekend across Kodagu.',
      category: 'weekend',
      coverUrl: null,
      coverPreset: 'hills',
      meetingPointName: 'NICE Road Junction Pickup',
      meetingPointAddress: 'Mysore Road, Bengaluru',
      meetingPointCity: 'Madikeri',
      meetingPointLat: 12.4244,
      meetingPointLng: 75.7382,
      instructions: 'Departure briefing shared in the group chat the evening before.',
      travelType: 'road_trip',
      destinations: [
        { id: 'dest-1', position: 0, name: 'Bengaluru (Departure)', city: 'Bengaluru', lat: 12.9716, lng: 77.5946 },
        { id: 'dest-2', position: 1, name: 'Kushalnagar', city: 'Kushalnagar', lat: 12.4561, lng: 75.9565 },
        { id: 'dest-3', position: 2, name: 'Madikeri Hills', city: 'Madikeri', lat: 12.4244, lng: 75.7382 },
      ],
      itinerary: [
        {
          id: 'it-1',
          dayNumber: 1,
          startTime: '06:30',
          activity: 'Meetup & roll out via Mysore Expressway',
          placeName: 'NICE Road Junction Pickup',
          notes: 'Quick breakfast halt near Bidadi.',
          position: 0,
        },
        {
          id: 'it-2',
          dayNumber: 1,
          startTime: '11:30',
          activity: 'Visit Namdroling Monastery (Golden Temple)',
          placeName: 'Kushalnagar',
          notes: 'Modest dress recommended.',
          position: 1,
        },
        {
          id: 'it-3',
          dayNumber: 1,
          startTime: '16:30',
          activity: 'Check in & sunset chai at viewpoint',
          placeName: 'Raja’s Seat, Madikeri',
          notes: null,
          position: 2,
        },
        {
          id: 'it-4',
          dayNumber: 2,
          startTime: '06:00',
          activity: 'Sunrise hike & misty ridge photos',
          placeName: 'Mandalpatti Peak',
          notes: 'Carry a light windcheater and water.',
          position: 0,
        },
        {
          id: 'it-5',
          dayNumber: 2,
          startTime: '13:00',
          activity: 'Estate coffee tasting & Kodava lunch',
          placeName: 'Madikeri Coffee Estate',
          notes: null,
          position: 1,
        },
        {
          id: 'it-6',
          dayNumber: 3,
          startTime: '09:30',
          activity: 'Morning walk to Abbey Falls & drive back',
          placeName: 'Abbey Falls',
          notes: 'Expected return to Bengaluru around 6:30 PM.',
          position: 0,
        },
      ],
      startAt: trip.startAt,
      endAt: trip.endAt,
      visibility: 'public',
      approvalMode: 'host',
      capacity: 5,
      status: 'published',
      participants: [
        {
          userId: 'preview-2',
          name: 'Kabir Mehta',
          username: 'kabir_trips',
          avatarUrl: null,
          status: 'confirmed',
          updatedAt: new Date().toISOString(),
        },
        {
          userId: 'preview-1',
          name: 'Aanya Rao',
          username: 'aanya_explores',
          avatarUrl: null,
          status: 'confirmed',
          updatedAt: new Date().toISOString(),
        },
        {
          userId: 'preview-3',
          name: 'Diya Nair',
          username: 'diya_creates',
          avatarUrl: null,
          status: 'confirmed',
          updatedAt: new Date().toISOString(),
        },
      ],
      createdAt: new Date().toISOString(),
    },
    {
      id: 'preview-hangout-past',
      groupId: 'grp-preview-4',
      type: 'hangout',
      hostId: 'preview-3',
      hostName: 'Diya Nair',
      hostUsername: 'diya_creates',
      title: 'Sunday Sketch & Vinyl Jam',
      description: 'Relaxed afternoon sketching session with indie vinyl records.',
      category: 'arts',
      coverUrl: null,
      coverPreset: 'cafe',
      meetingPointName: 'Fort Kochi Beach Walkway',
      meetingPointAddress: 'Princess Street, Fort Kochi, Kochi',
      meetingPointCity: 'Kochi',
      meetingPointLat: 9.9675,
      meetingPointLng: 76.2421,
      instructions: 'Met near the central benches.',
      startAt: past.startAt,
      endAt: past.endAt,
      visibility: 'public',
      approvalMode: 'auto',
      capacity: 8,
      status: 'completed',
      participants: [
        {
          userId: 'preview-3',
          name: 'Diya Nair',
          username: 'diya_creates',
          avatarUrl: null,
          status: 'confirmed',
          updatedAt: new Date().toISOString(),
        },
        {
          userId: 'preview-user',
          name: 'You',
          username: 'member',
          avatarUrl: null,
          status: 'confirmed',
          updatedAt: new Date().toISOString(),
        },
      ],
      createdAt: new Date().toISOString(),
    },
  ];
}

export async function fetchPlaceSuggestions(
  query: string,
  city: string
): Promise<PlaceSuggestion[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) {
    return PREVIEW_PLACES.filter(
      (p) => !city || (p.city ?? '').toLowerCase() === city.toLowerCase()
    ).slice(0, 5);
  }

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.functions.invoke('places-proxy', {
      body: { query: trimmed, city },
    });
    if (!error && data && Array.isArray(data.suggestions) && data.suggestions.length > 0) {
      return data.suggestions as PlaceSuggestion[];
    }
  }

  const q = trimmed.toLowerCase();
  return PREVIEW_PLACES.filter(
    (p) =>
      p.name.toLowerCase().includes(q) ||
      p.address.toLowerCase().includes(q) ||
      (p.city ?? '').toLowerCase().includes(q)
  );
}

export async function uploadPlanCoverIfNeeded(
  userId: string,
  localUri: string | null
): Promise<string | null> {
  if (!localUri) return null;
  if (localUri.startsWith('http://') || localUri.startsWith('https://')) {
    return localUri;
  }
  if (!isSupabaseConfigured || !supabase) {
    return localUri;
  }

  const ext = localUri.split('.').pop()?.split('?')[0]?.toLowerCase() || 'jpg';
  const safeExt = ['jpg', 'jpeg', 'png', 'webp'].includes(ext) ? ext : 'jpg';
  const path = `${userId}/cover-${Date.now()}.${safeExt}`;

  const response = await fetch(localUri);
  const blob = await response.blob();

  const { error } = await supabase.storage.from('plan-covers').upload(path, blob, {
    contentType:
      safeExt === 'png' ? 'image/png' : safeExt === 'webp' ? 'image/webp' : 'image/jpeg',
    upsert: true,
  });

  if (error) {
    throw new Error(error.message);
  }

  const { data } = supabase.storage.from('plan-covers').getPublicUrl(path);
  return data.publicUrl;
}

export async function fetchPlansRemote(): Promise<PlanRecord[]> {
  if (!isSupabaseConfigured || !supabase) {
    return buildInitialPreviewPlans();
  }

  const { data, error } = await supabase
    .from('plans')
    .select(
      `
      id, group_id, type, host_id, title, description, category, cover_url,
      meeting_point_name, meeting_point_address, meeting_point_city,
      meeting_point_lat, meeting_point_lng, instructions, travel_type,
      start_at, end_at, visibility, approval_mode, capacity, status, created_at,
      host:profiles!plans_host_id_fkey(name, username),
      trip_destinations(id, position, name, city, lat, lng),
      trip_itinerary_items(id, day_number, start_time, activity, place_name, notes, position),
      plan_participants(
        user_id, status, updated_at,
        profile:profiles!plan_participants_user_id_fkey(name, username, avatar_url)
      )
    `
    )
    .in('status', ['published', 'completed', 'cancelled'])
    .order('start_at', { ascending: true })
    .limit(50);

  if (error || !data) return [];

  return data.map((row) => {
    const hostRel = row.host as { name?: string; username?: string } | { name?: string; username?: string }[] | null;
    const hostObj = Array.isArray(hostRel) ? hostRel[0] : hostRel;
    const partRows = Array.isArray(row.plan_participants) ? row.plan_participants : [];
    const destRows = Array.isArray(row.trip_destinations) ? row.trip_destinations : [];
    const itRows = Array.isArray(row.trip_itinerary_items) ? row.trip_itinerary_items : [];

    return {
      id: row.id,
      groupId: row.group_id,
      type: row.type as PlanType,
      hostId: row.host_id,
      hostName: hostObj?.name || hostObj?.username || 'MinGo host',
      hostUsername: hostObj?.username || 'host',
      title: row.title,
      description: row.description,
      category: row.category as PlanCategoryId,
      coverUrl: row.cover_url,
      meetingPointName: row.meeting_point_name,
      meetingPointAddress: row.meeting_point_address,
      meetingPointCity: row.meeting_point_city,
      meetingPointLat: row.meeting_point_lat,
      meetingPointLng: row.meeting_point_lng,
      instructions: row.instructions,
      travelType: (row.travel_type as TravelType | null) ?? null,
      destinations: destRows
        .map((d) => ({
          id: d.id,
          position: d.position,
          name: d.name,
          city: d.city ?? null,
          lat: d.lat ?? null,
          lng: d.lng ?? null,
        }))
        .sort((a, b) => a.position - b.position),
      itinerary: itRows
        .map((it) => ({
          id: it.id,
          dayNumber: it.day_number,
          startTime: it.start_time ?? null,
          activity: it.activity,
          placeName: it.place_name ?? null,
          notes: it.notes ?? null,
          position: it.position,
        }))
        .sort((a, b) => a.dayNumber - b.dayNumber || a.position - b.position),
      startAt: row.start_at,
      endAt: row.end_at,
      visibility: row.visibility as PlanVisibility,
      approvalMode: row.approval_mode as PlanApprovalMode,
      capacity: row.capacity,
      status: row.status as PlanStatus,
      participants: partRows.map((p) => {
        const profRel = p.profile as
          | { name?: string; username?: string; avatar_url?: string | null }
          | { name?: string; username?: string; avatar_url?: string | null }[]
          | null;
        const prof = Array.isArray(profRel) ? profRel[0] : profRel;
        return {
          userId: p.user_id,
          name: prof?.name || prof?.username || 'Member',
          username: prof?.username || 'member',
          avatarUrl: prof?.avatar_url ?? null,
          status: p.status as ParticipationStatus,
          updatedAt: p.updated_at,
        };
      }),
      createdAt: row.created_at,
    };
  });
}
