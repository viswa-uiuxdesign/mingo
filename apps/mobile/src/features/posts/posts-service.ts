import type { ImageProps } from 'expo-image';

import { isSupabaseConfigured, supabase } from '@/lib/supabase';

export interface PostRecord {
  id: string;
  authorId: string;
  authorName: string;
  authorUsername: string;
  caption: string | null;
  mediaUrl: string | null;
  mediaPreset?: 'cafe' | 'hills';
  city: string | null;
  placeLabel: string | null;
  likesCount: number;
  likedByMe: boolean;
  savedByMe: boolean;
  createdAt: string;
}

function minsAgo(mins: number): string {
  return new Date(Date.now() - mins * 60 * 1000).toISOString();
}

export function getPostImageSource(
  post: Pick<PostRecord, 'mediaUrl' | 'mediaPreset'>
): ImageProps['source'] | null {
  if (post.mediaUrl) return { uri: post.mediaUrl };
  if (post.mediaPreset === 'hills') return require('@/assets/images/trip_hills.jpg');
  if (post.mediaPreset === 'cafe') return require('@/assets/images/hangout_cafe.jpg');
  return null;
}

export function buildInitialPreviewPosts(): PostRecord[] {
  return [
    {
      id: 'post-1',
      authorId: 'preview-1',
      authorName: 'Aanya Rao',
      authorUsername: 'aanya_explores',
      caption:
        'Golden hour pour-over and a quiet corner table before our Saturday sketch walk. Indiranagar never misses.',
      mediaUrl: null,
      mediaPreset: 'cafe',
      city: 'Bengaluru',
      placeLabel: 'Third Wave Coffee, 12th Main',
      likesCount: 24,
      likedByMe: false,
      savedByMe: false,
      createdAt: minsAgo(95),
    },
    {
      id: 'post-2',
      authorId: 'preview-2',
      authorName: 'Kabir Mehta',
      authorUsername: 'kabir_trips',
      caption:
        'Scouted the misty ridge trail above Madikeri for next weekend’s drive. Two seats still open if anyone wants to join!',
      mediaUrl: null,
      mediaPreset: 'hills',
      city: 'Madikeri',
      placeLabel: 'Raja’s Seat Viewpoint',
      likesCount: 41,
      likedByMe: true,
      savedByMe: true,
      createdAt: minsAgo(60 * 5),
    },
    {
      id: 'post-3',
      authorId: 'preview-3',
      authorName: 'Diya Nair',
      authorUsername: 'diya_creates',
      caption:
        'Anyone know a cozy pottery studio or Sunday vinyl cafe in Kochi with space for 6–8 people?',
      mediaUrl: null,
      city: 'Kochi',
      placeLabel: 'Fort Kochi',
      likesCount: 11,
      likedByMe: false,
      savedByMe: false,
      createdAt: minsAgo(60 * 14),
    },
  ];
}

export async function uploadPostMediaIfNeeded(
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
  const path = `${userId}/post-${Date.now()}.${safeExt}`;

  const response = await fetch(localUri);
  const blob = await response.blob();

  const { error } = await supabase.storage.from('post-media').upload(path, blob, {
    contentType:
      safeExt === 'png' ? 'image/png' : safeExt === 'webp' ? 'image/webp' : 'image/jpeg',
    upsert: false,
  });
  if (error) throw new Error(error.message);

  const { data } = supabase.storage.from('post-media').getPublicUrl(path);
  return data.publicUrl;
}
