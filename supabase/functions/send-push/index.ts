// Supabase Edge Function: send-push
// Sends Expo push notifications respecting per-user `notification_preferences`
// and per-group `muted_until` flags.
//
// Deploy with:
//   supabase functions deploy send-push
// Trigger from a database webhook or server-side workflow using the service role key.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

type PushCategory = 'social' | 'plans' | 'invites' | 'chat';

const PREF_COLUMN: Record<PushCategory, string> = {
  social: 'social_enabled',
  plans: 'plans_enabled',
  invites: 'invites_enabled',
  chat: 'chat_enabled',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const expectedSecret = Deno.env.get('PUSH_WEBHOOK_SECRET') || serviceRoleKey;

    // Require privileged bearer token so public callers cannot spam push notifications.
    const authHeader = req.headers.get('Authorization') ?? '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!expectedSecret || !token || token !== expectedSecret) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const admin = createClient(supabaseUrl, serviceRoleKey);

    const body = await req.json();
    const rawUserIds: unknown[] = Array.isArray(body.userIds) ? body.userIds : [];
    const userIds = Array.from(
      new Set(rawUserIds.filter((id): id is string => typeof id === 'string' && id.length > 0))
    ).slice(0, 500);
    const category: PushCategory = ['social', 'plans', 'invites', 'chat'].includes(body.category)
      ? body.category
      : 'plans';
    const title = typeof body.title === 'string' ? body.title.slice(0, 100) : 'MinGo';
    const messageBody = typeof body.body === 'string' ? body.body.slice(0, 300) : '';
    const groupId = typeof body.groupId === 'string' ? body.groupId : null;
    const dataPayload = body.data && typeof body.data === 'object' ? body.data : {};

    if (userIds.length === 0) {
      return new Response(JSON.stringify({ sent: 0 }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const prefCol = PREF_COLUMN[category];

    // 1. Filter out users who disabled this notification category
    const { data: prefsRows } = await admin
      .from('notification_preferences')
      .select(`user_id, ${prefCol}`)
      .in('user_id', userIds);

    const disabledSet = new Set<string>();
    for (const row of prefsRows ?? []) {
      const rec = row as Record<string, unknown>;
      if (rec[prefCol] === false && typeof rec.user_id === 'string') {
        disabledSet.add(rec.user_id);
      }
    }

    // 2. If chat push, filter out members who muted this group
    const mutedSet = new Set<string>();
    if (category === 'chat' && groupId) {
      const nowIso = new Date().toISOString();
      const { data: memberRows } = await admin
        .from('group_members')
        .select('user_id, muted_until')
        .eq('group_id', groupId)
        .in('user_id', userIds)
        .is('left_at', null);

      for (const m of memberRows ?? []) {
        if (m.muted_until && m.muted_until > nowIso) {
          mutedSet.add(m.user_id);
        }
      }
    }

    const eligibleUserIds = userIds.filter(
      (id) => !disabledSet.has(id) && !mutedSet.has(id)
    );

    if (eligibleUserIds.length === 0) {
      return new Response(JSON.stringify({ sent: 0, filteredOut: userIds.length }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // 3. Fetch registered Expo push tokens
    const { data: tokenRows } = await admin
      .from('push_tokens')
      .select('token')
      .in('user_id', eligibleUserIds);

    const tokens = (tokenRows ?? []).map((r) => r.token).filter(Boolean);
    if (tokens.length === 0) {
      return new Response(JSON.stringify({ sent: 0, reason: 'no_tokens' }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const messages = tokens.map((to) => ({
      to,
      sound: 'default',
      title,
      body: messageBody,
      data: dataPayload,
    }));

    const expoHeaders: Record<string, string> = {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    };
    const expoAccessToken = Deno.env.get('EXPO_PUSH_ACCESS_TOKEN');
    if (expoAccessToken) {
      expoHeaders.Authorization = `Bearer ${expoAccessToken}`;
    }

    const expoRes = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: expoHeaders,
      body: JSON.stringify(messages),
    });

    const result = await expoRes.json().catch(() => ({}));
    return new Response(
      JSON.stringify({ ok: expoRes.ok, sent: messages.length, result }),
      {
        status: expoRes.ok ? 200 : 502,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({
        error: err instanceof Error ? err.message : 'Push dispatch failed',
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
