// Supabase Edge Function: delete-account
// Fulfills Apple App Store & Google Play in-app account deletion requirements.
//
// Deploy with:
//   supabase functions deploy delete-account
// Requires built-in env vars: SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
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
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Missing Authorization header' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

    // Verify caller identity via their JWT
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const {
      data: { user },
      error: authError,
    } = await userClient.auth.getUser();

    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Invalid or expired session' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const admin = createClient(supabaseUrl, serviceRoleKey);
    const nowIso = new Date().toISOString();

    // 1. Cancel upcoming hosted published plans and notify confirmed participants
    const { data: upcomingPlans } = await admin
      .from('plans')
      .select('id, title, group_id')
      .eq('host_id', user.id)
      .eq('status', 'published')
      .gt('end_at', nowIso);

    if (upcomingPlans && upcomingPlans.length > 0) {
      for (const plan of upcomingPlans) {
        const { data: confirmed } = await admin
          .from('plan_participants')
          .select('user_id')
          .eq('plan_id', plan.id)
          .eq('status', 'confirmed')
          .neq('user_id', user.id);

        if (confirmed && confirmed.length > 0) {
          await admin.from('notifications').insert(
            confirmed.map((row) => ({
              user_id: row.user_id,
              category: 'plans',
              type: 'plan_cancelled',
              target_type: 'plan',
              target_id: plan.id,
              title: 'Plan cancelled',
              body: `"${plan.title}" was cancelled because the host deleted their account.`,
            }))
          );
        }

        if (plan.group_id) {
          await admin.from('messages').insert({
            group_id: plan.group_id,
            plan_id: plan.id,
            type: 'system',
            body: `Plan "${plan.title}" was cancelled because the host deleted their account.`,
          });
        }

        await admin.from('plans').update({ status: 'cancelled' }).eq('id', plan.id);
      }
    }

    // 2. Clean up owned files in public & private storage buckets
    for (const bucket of ['avatars', 'post-media', 'plan-covers', 'chat-media']) {
      const { data: files } = await admin.storage.from(bucket).list(user.id);
      if (files && files.length > 0) {
        const paths = files.map((file) => `${user.id}/${file.name}`);
        await admin.storage.from(bucket).remove(paths);
      }
    }

    // 3. Delete auth user (cascades profile, follows, blocks, interests, push tokens, notifications)
    // Historical messages keep sender_id = NULL and reports keep reporter_id = NULL.
    const { error: deleteError } = await admin.auth.admin.deleteUser(user.id);
    if (deleteError) {
      return new Response(JSON.stringify({ error: deleteError.message }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({
        error: err instanceof Error ? err.message : 'Account deletion failed',
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
