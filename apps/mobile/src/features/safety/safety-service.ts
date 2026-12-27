import {
  createReportSchema,
  type ReportReason,
  type ReportTargetType,
} from '@mingo/shared';

import { isSupabaseConfigured, supabase } from '@/lib/supabase';

export interface ServiceResult<T = void> {
  ok: boolean;
  data?: T;
  error?: string;
}

export interface NotificationPrefsState {
  social_enabled: boolean;
  plans_enabled: boolean;
  invites_enabled: boolean;
  chat_enabled: boolean;
}

export const DEFAULT_NOTIFICATION_PREFS: NotificationPrefsState = {
  social_enabled: true,
  plans_enabled: true,
  invites_enabled: true,
  chat_enabled: true,
};

export interface SubmittedReportPreview {
  id: string;
  targetType: ReportTargetType;
  targetId: string;
  reason: ReportReason;
  details: string | null;
  createdAt: string;
}

export async function submitReport(params: {
  reporterId: string | null;
  targetType: ReportTargetType;
  targetId: string;
  reason: ReportReason;
  details?: string;
}): Promise<ServiceResult<SubmittedReportPreview>> {
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    params.targetId
  );

  if (!isSupabaseConfigured || !supabase) {
    return {
      ok: true,
      data: {
        id: `preview-report-${Date.now()}`,
        targetType: params.targetType,
        targetId: params.targetId,
        reason: params.reason,
        details: params.details?.trim() || null,
        createdAt: new Date().toISOString(),
      },
    };
  }

  if (!params.reporterId) {
    return { ok: false, error: 'You must be signed in to submit a report.' };
  }

  if (!isUuid) {
    return { ok: false, error: 'Invalid report target.' };
  }

  const parsed = createReportSchema.safeParse({
    target_type: params.targetType,
    target_id: params.targetId,
    reason: params.reason,
    details: params.details?.trim() || null,
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? 'Please check your report details.',
    };
  }

  const { data, error } = await supabase
    .from('reports')
    .insert({
      reporter_id: params.reporterId,
      target_type: parsed.data.target_type,
      target_id: parsed.data.target_id,
      reason: parsed.data.reason,
      details: parsed.data.details ?? null,
    })
    .select('id, created_at')
    .single();

  if (error) {
    if (error.code === '23505') {
      return {
        ok: false,
        error: 'You already have an open report for this item. Our moderation team is reviewing it.',
      };
    }
    return { ok: false, error: error.message };
  }

  return {
    ok: true,
    data: {
      id: data.id,
      targetType: parsed.data.target_type,
      targetId: parsed.data.target_id,
      reason: parsed.data.reason,
      details: parsed.data.details ?? null,
      createdAt: data.created_at,
    },
  };
}

export async function blockUserRemote(targetUserId: string): Promise<ServiceResult> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: true };
  }

  const { error } = await supabase.rpc('block_user', { p_target_id: targetUserId });
  if (error) {
    return { ok: false, error: error.message };
  }
  return { ok: true };
}

export async function unblockUserRemote(targetUserId: string): Promise<ServiceResult> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: true };
  }

  const { error } = await supabase.rpc('unblock_user', { p_target_id: targetUserId });
  if (error) {
    return { ok: false, error: error.message };
  }
  return { ok: true };
}

export async function setFollowRemote(params: {
  followerId: string;
  followingId: string;
  follow: boolean;
}): Promise<ServiceResult> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: true };
  }

  if (params.follow) {
    const { error } = await supabase.from('follows').upsert(
      { follower_id: params.followerId, following_id: params.followingId },
      { onConflict: 'follower_id,following_id' }
    );
    if (error) return { ok: false, error: error.message };
  } else {
    const { error } = await supabase
      .from('follows')
      .delete()
      .eq('follower_id', params.followerId)
      .eq('following_id', params.followingId);
    if (error) return { ok: false, error: error.message };
  }

  return { ok: true };
}

export async function fetchNotificationPrefsRemote(
  userId: string
): Promise<NotificationPrefsState> {
  if (!isSupabaseConfigured || !supabase) {
    return DEFAULT_NOTIFICATION_PREFS;
  }

  const { data } = await supabase
    .from('notification_preferences')
    .select('social_enabled, plans_enabled, invites_enabled, chat_enabled')
    .eq('user_id', userId)
    .maybeSingle();

  if (!data) return DEFAULT_NOTIFICATION_PREFS;
  return data;
}

export async function saveNotificationPrefsRemote(
  userId: string,
  prefs: NotificationPrefsState
): Promise<ServiceResult> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: true };
  }

  const { error } = await supabase.from('notification_preferences').upsert({
    user_id: userId,
    ...prefs,
  });

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function deleteAccountRemote(): Promise<ServiceResult> {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: true };
  }

  const { data, error } = await supabase.functions.invoke('delete-account', {
    method: 'POST',
  });

  if (error) {
    return { ok: false, error: error.message || 'Unable to delete account right now.' };
  }

  if (data && typeof data === 'object' && 'error' in data && data.error) {
    return { ok: false, error: String(data.error) };
  }

  return { ok: true };
}
