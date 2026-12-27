import { isSupabaseConfigured, supabase } from '@/lib/supabase';

export interface PublicProfileData {
  id: string;
  name: string;
  username: string;
  avatarUrl: string | null;
  bio: string | null;
  city: string | null;
  interests: string[];
  followersCount: number;
  followingCount: number;
  plansCount: number;
  postsCount: number;
  joinedLabel: string;
}

export const PREVIEW_PUBLIC_PROFILES: PublicProfileData[] = [
  {
    id: 'preview-1',
    name: 'Aanya Rao',
    username: 'aanya_explores',
    avatarUrl: null,
    bio: 'Weekend trails, specialty coffee, and sunrise photo walks across Bengaluru.',
    city: 'Bengaluru',
    interests: ['coffee', 'outdoors', 'photography', 'arts'],
    followersCount: 142,
    followingCount: 68,
    plansCount: 9,
    postsCount: 14,
    joinedLabel: 'Member since 2026',
  },
  {
    id: 'preview-2',
    name: 'Kabir Mehta',
    username: 'kabir_trips',
    avatarUrl: null,
    bio: 'Organizing small-group coastal drives, estate getaways, and street food crawls.',
    city: 'Mumbai',
    interests: ['weekend', 'food', 'adventure', 'music'],
    followersCount: 215,
    followingCount: 84,
    plansCount: 12,
    postsCount: 21,
    joinedLabel: 'Member since 2026',
  },
  {
    id: 'preview-3',
    name: 'Diya Nair',
    username: 'diya_creates',
    avatarUrl: null,
    bio: 'Pottery jams, indie gigs, and relaxed Sunday cafe mornings.',
    city: 'Kochi',
    interests: ['arts', 'music', 'coffee', 'wellness'],
    followersCount: 96,
    followingCount: 51,
    plansCount: 6,
    postsCount: 8,
    joinedLabel: 'Member since 2026',
  },
  {
    id: 'preview-4',
    name: 'Rohan Iyer',
    username: 'rohan_runs',
    avatarUrl: null,
    bio: '5K run clubs and post-run filter coffee hangouts.',
    city: 'Pune',
    interests: ['sports', 'wellness', 'food'],
    followersCount: 74,
    followingCount: 39,
    plansCount: 4,
    postsCount: 5,
    joinedLabel: 'Member since 2026',
  },
];

export async function fetchPublicProfile(
  profileId: string
): Promise<PublicProfileData | null> {
  if (!isSupabaseConfigured || !supabase) {
    return PREVIEW_PUBLIC_PROFILES.find((p) => p.id === profileId) ?? null;
  }

  const { data: profile, error } = await supabase
    .from('profiles')
    .select('id, name, username, avatar_url, bio, city, created_at')
    .eq('id', profileId)
    .maybeSingle();

  if (error || !profile) return null;

  const [{ data: countsRows }, { data: interestRows }] = await Promise.all([
    supabase.rpc('get_profile_counts', { p_profile_id: profileId }),
    supabase
      .from('user_interests')
      .select('interests(slug)')
      .eq('user_id', profileId),
  ]);

  const counts = Array.isArray(countsRows) ? countsRows[0] : countsRows;
  const interests = (interestRows ?? [])
    .map((row) => {
      const item = row.interests as { slug?: string } | { slug?: string }[] | null;
      return Array.isArray(item) ? item[0]?.slug : item?.slug;
    })
    .filter((slug): slug is string => Boolean(slug));

  const year = new Date(profile.created_at).getFullYear();

  return {
    id: profile.id,
    name: profile.name || profile.username || 'MinGo member',
    username: profile.username ?? 'member',
    avatarUrl: profile.avatar_url ?? null,
    bio: profile.bio ?? null,
    city: profile.city ?? null,
    interests,
    followersCount: Number(counts?.followers_count ?? 0),
    followingCount: Number(counts?.following_count ?? 0),
    plansCount: Number(counts?.plans_count ?? 0),
    postsCount: Number(counts?.posts_count ?? 0),
    joinedLabel: `Member since ${year}`,
  };
}

export async function fetchBlockedProfiles(
  blockedIds: string[]
): Promise<{ id: string; name: string; username: string; avatarUrl: string | null }[]> {
  if (blockedIds.length === 0) return [];

  if (!isSupabaseConfigured || !supabase) {
    return blockedIds.map((id) => {
      const match = PREVIEW_PUBLIC_PROFILES.find((p) => p.id === id);
      return {
        id,
        name: match?.name ?? 'Blocked user',
        username: match?.username ?? 'member',
        avatarUrl: match?.avatarUrl ?? null,
      };
    });
  }

  const { data } = await supabase
    .from('profiles')
    .select('id, name, username, avatar_url')
    .in('id', blockedIds);

  return (data ?? []).map((row) => ({
    id: row.id,
    name: row.name || row.username || 'MinGo member',
    username: row.username ?? 'member',
    avatarUrl: row.avatar_url ?? null,
  }));
}

export async function uploadAvatarIfNeeded(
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
  const path = `${userId}/avatar-${Date.now()}.${safeExt}`;

  const response = await fetch(localUri);
  const blob = await response.blob();

  const { error } = await supabase.storage.from('avatars').upload(path, blob, {
    contentType: safeExt === 'png' ? 'image/png' : safeExt === 'webp' ? 'image/webp' : 'image/jpeg',
    upsert: true,
  });

  if (error) {
    throw new Error(error.message);
  }

  const { data } = supabase.storage.from('avatars').getPublicUrl(path);
  return data.publicUrl;
}

export interface SuggestedProfileCard {
  id: string;
  name: string;
  username: string;
  city: string | null;
  bio: string | null;
  avatarUrl: string | null;
}

export async function fetchSuggestedProfiles(
  currentUserId: string | null,
  blockedIds: string[]
): Promise<SuggestedProfileCard[]> {
  if (!isSupabaseConfigured || !supabase) {
    return PREVIEW_PUBLIC_PROFILES.filter(
      (person) => !blockedIds.includes(person.id)
    ).map((person) => ({
      id: person.id,
      name: person.name,
      username: person.username,
      city: person.city,
      bio: person.bio,
      avatarUrl: person.avatarUrl,
    }));
  }

  let query = supabase
    .from('profiles')
    .select('id, name, username, city, bio, avatar_url')
    .eq('status', 'active')
    .limit(20);

  if (currentUserId) {
    query = query.neq('id', currentUserId);
  }

  const { data, error } = await query;
  if (error || !data) return [];

  return data
    .filter((row) => !blockedIds.includes(row.id))
    .map((row) => ({
      id: row.id,
      name: row.name || row.username || 'MinGo member',
      username: row.username ?? 'member',
      city: row.city ?? null,
      bio: row.bio ?? null,
      avatarUrl: row.avatar_url ?? null,
    }));
}

