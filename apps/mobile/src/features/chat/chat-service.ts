import type { MessageType, NotificationType } from '@mingo/shared';

import { isSupabaseConfigured, supabase } from '@/lib/supabase';

export interface ChatGroupMember {
  userId: string;
  name: string;
  username: string;
  role: 'host' | 'member';
}

export interface ChatGroupSummary {
  id: string;
  name: string;
  originPlanId: string | null;
  status: 'active' | 'archived';
  muted: boolean;
  members: ChatGroupMember[];
}

export interface ChatMessageItem {
  id: string;
  groupId: string;
  planId: string | null;
  senderId: string | null;
  senderName: string;
  type: MessageType;
  body: string | null;
  mediaUrl: string | null;
  createdAt: string;
}

export interface AppNotificationItem {
  id: string;
  category: 'social' | 'plans' | 'invites';
  type: NotificationType;
  actorId: string | null;
  targetType: 'user' | 'post' | 'plan' | 'group' | null;
  targetId: string | null;
  title: string;
  body: string | null;
  readAt: string | null;
  createdAt: string;
}

export function buildInitialPreviewGroups(): ChatGroupSummary[] {
  return [
    {
      id: 'grp-preview-1',
      name: 'Coffee in Indiranagar',
      originPlanId: 'preview-hangout-1',
      status: 'active',
      muted: false,
      members: [
        { userId: 'preview-1', name: 'Aanya Rao', username: 'aanya_explores', role: 'host' },
        { userId: 'preview-3', name: 'Diya Nair', username: 'diya_creates', role: 'member' },
      ],
    },
    {
      id: 'grp-preview-own',
      name: 'Board Games & Chai Night',
      originPlanId: 'preview-hangout-own',
      status: 'active',
      muted: false,
      members: [
        { userId: 'preview-user', name: 'You', username: 'member', role: 'host' },
        { userId: 'preview-2', name: 'Kabir Mehta', username: 'kabir_trips', role: 'member' },
      ],
    },
    {
      id: 'grp-preview-4',
      name: 'Sunday Sketch & Vinyl Jam',
      originPlanId: 'preview-hangout-past',
      status: 'active',
      muted: false,
      members: [
        { userId: 'preview-3', name: 'Diya Nair', username: 'diya_creates', role: 'host' },
        { userId: 'preview-user', name: 'You', username: 'member', role: 'member' },
      ],
    },
  ];
}

function minsAgo(mins: number): string {
  return new Date(Date.now() - mins * 60 * 1000).toISOString();
}

export function buildInitialPreviewMessages(): Record<string, ChatMessageItem[]> {
  return {
    'grp-preview-1': [
      {
        id: 'm1',
        groupId: 'grp-preview-1',
        planId: 'preview-hangout-1',
        senderId: null,
        senderName: 'System',
        type: 'system',
        body: 'Plan created: Coffee in Indiranagar',
        mediaUrl: null,
        createdAt: minsAgo(180),
      },
      {
        id: 'm2',
        groupId: 'grp-preview-1',
        planId: null,
        senderId: 'preview-1',
        senderName: 'Aanya Rao',
        type: 'text',
        body: 'Hey everyone! Grabbing the big table near the front window at Third Wave.',
        mediaUrl: null,
        createdAt: minsAgo(90),
      },
      {
        id: 'm3',
        groupId: 'grp-preview-1',
        planId: null,
        senderId: 'preview-3',
        senderName: 'Diya Nair',
        type: 'text',
        body: 'Sounds lovely — bringing extra charcoal pencils if anyone wants to sketch!',
        mediaUrl: null,
        createdAt: minsAgo(45),
      },
    ],
    'grp-preview-4': [
      {
        id: 'm10',
        groupId: 'grp-preview-4',
        planId: 'preview-hangout-past',
        senderId: null,
        senderName: 'System',
        type: 'system',
        body: 'Plan ended: Sunday Sketch & Vinyl Jam. This group chat stays open so you can create new plans together!',
        mediaUrl: null,
        createdAt: minsAgo(60 * 24 * 3),
      },
      {
        id: 'm11',
        groupId: 'grp-preview-4',
        planId: null,
        senderId: 'preview-3',
        senderName: 'Diya Nair',
        type: 'text',
        body: 'That was such a good afternoon! Want to do another vinyl & coffee session next weekend?',
        mediaUrl: null,
        createdAt: minsAgo(120),
      },
    ],
  };
}

export function buildInitialPreviewNotifications(): AppNotificationItem[] {
  return [
    {
      id: 'n1',
      category: 'plans',
      type: 'join_request',
      actorId: 'preview-3',
      targetType: 'plan',
      targetId: 'preview-hangout-1',
      title: 'Join request received',
      body: 'Diya Nair asked to join your upcoming hangout.',
      readAt: null,
      createdAt: minsAgo(18),
    },
    {
      id: 'n2',
      category: 'social',
      type: 'new_follower',
      actorId: 'preview-1',
      targetType: 'user',
      targetId: 'preview-1',
      title: 'New follower',
      body: 'Aanya Rao started following you.',
      readAt: null,
      createdAt: minsAgo(65),
    },
    {
      id: 'n3',
      category: 'invites',
      type: 'plan_invite',
      actorId: 'preview-2',
      targetType: 'plan',
      targetId: 'preview-trip-1',
      title: 'Trip invitation',
      body: 'Kabir Mehta invited you to Weekend drive to Coorg.',
      readAt: null,
      createdAt: minsAgo(240),
    },
    {
      id: 'n4',
      category: 'plans',
      type: 'new_plan_in_group',
      actorId: 'preview-3',
      targetType: 'group',
      targetId: 'grp-preview-4',
      title: 'Group chat stays open',
      body: 'Sunday Sketch & Vinyl Jam ended — tap to plan your next meet-up together.',
      readAt: minsAgo(30),
      createdAt: minsAgo(60 * 20),
    },
  ];
}

export function formatShortTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const diffMins = Math.floor((Date.now() - d.getTime()) / 60000);
  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHrs = Math.floor(diffMins / 60);
  if (diffHrs < 24) return `${diffHrs}h ago`;
  return d.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
}

export async function uploadChatMediaIfNeeded(
  groupId: string,
  localUri: string
): Promise<string> {
  if (localUri.startsWith('http://') || localUri.startsWith('https://')) {
    return localUri;
  }
  if (!isSupabaseConfigured || !supabase) {
    return localUri;
  }

  const ext = localUri.split('.').pop()?.split('?')[0]?.toLowerCase() || 'jpg';
  const safeExt = ['jpg', 'jpeg', 'png', 'webp'].includes(ext) ? ext : 'jpg';
  const path = `${groupId}/msg-${Date.now()}.${safeExt}`;

  const response = await fetch(localUri);
  const blob = await response.blob();

  const { error } = await supabase.storage.from('chat-media').upload(path, blob, {
    contentType:
      safeExt === 'png' ? 'image/png' : safeExt === 'webp' ? 'image/webp' : 'image/jpeg',
    upsert: false,
  });

  if (error) throw new Error(error.message);

  const { data, error: signedErr } = await supabase.storage
    .from('chat-media')
    .createSignedUrl(path, 60 * 60 * 24 * 7);

  if (signedErr || !data?.signedUrl) {
    throw new Error(signedErr?.message ?? 'Could not create media URL');
  }
  return data.signedUrl;
}
