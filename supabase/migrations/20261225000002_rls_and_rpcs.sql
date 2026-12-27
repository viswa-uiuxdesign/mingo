-- MinGo Row Level Security policies, atomic capacity RPCs, storage buckets, and realtime setup

-- ---------------------------------------------------------------------------
-- Helper functions
-- ---------------------------------------------------------------------------
create or replace function public.is_staff(p_user_id uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = p_user_id
      and role in ('moderator', 'admin')
      and status = 'active'
  );
$$;

create or replace function public.current_user_role()
returns public.user_role
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.current_user_status()
returns public.account_status
language sql
stable
security definer
set search_path = public
as $$
  select status from public.profiles where id = auth.uid();
$$;

create or replace function public.is_blocked(p_a uuid, p_b uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.blocks
    where (blocker_id = p_a and blocked_id = p_b)
       or (blocker_id = p_b and blocked_id = p_a)
  );
$$;

create or replace function public.is_active_group_member(p_group_id uuid, p_user_id uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.group_members
    where group_id = p_group_id
      and user_id = p_user_id
      and left_at is null
  );
$$;

create or replace function public.is_group_host(p_group_id uuid, p_user_id uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.group_members
    where group_id = p_group_id
      and user_id = p_user_id
      and role = 'host'
      and left_at is null
  );
$$;

create or replace function public.is_plan_host(p_plan_id uuid, p_user_id uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.plans
    where id = p_plan_id
      and host_id = p_user_id
  );
$$;

create or replace function public.can_view_plan(p_plan_id uuid, p_user_id uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.plans p
    where p.id = p_plan_id
      and (
        p.host_id = p_user_id
        or public.is_staff(p_user_id)
        or (
          not public.is_blocked(p.host_id, p_user_id)
          and (
            (p.visibility = 'public' and p.status in ('published', 'completed', 'cancelled'))
            or exists (
              select 1 from public.plan_participants pp
              where pp.plan_id = p.id
                and pp.user_id = p_user_id
                and pp.status in ('invited', 'pending', 'confirmed')
            )
            or (
              p.group_id is not null
              and public.is_active_group_member(p.group_id, p_user_id)
              and p.status <> 'draft'
            )
          )
        )
      )
  );
$$;

-- ---------------------------------------------------------------------------
-- Enable RLS on every table
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.interests enable row level security;
alter table public.user_interests enable row level security;
alter table public.follows enable row level security;
alter table public.blocks enable row level security;
alter table public.chat_groups enable row level security;
alter table public.group_members enable row level security;
alter table public.plans enable row level security;
alter table public.trip_destinations enable row level security;
alter table public.trip_itinerary_items enable row level security;
alter table public.plan_participants enable row level security;
alter table public.posts enable row level security;
alter table public.post_likes enable row level security;
alter table public.post_saves enable row level security;
alter table public.messages enable row level security;
alter table public.notifications enable row level security;
alter table public.notification_preferences enable row level security;
alter table public.push_tokens enable row level security;
alter table public.reports enable row level security;
alter table public.recent_searches enable row level security;

-- ---------------------------------------------------------------------------
-- Profiles & interests
-- ---------------------------------------------------------------------------
create policy "profiles_select_visible"
  on public.profiles for select to authenticated
  using (
    id = auth.uid()
    or public.is_staff()
    or (status = 'active' and not public.is_blocked(auth.uid(), id))
  );

create policy "profiles_update_own"
  on public.profiles for update to authenticated
  using (id = auth.uid() or public.is_staff())
  with check (
    (
      id = auth.uid()
      and role = public.current_user_role()
      and status = public.current_user_status()
    )
    or public.is_staff()
  );

create policy "interests_select_all"
  on public.interests for select to authenticated
  using (true);

create policy "user_interests_select_visible"
  on public.user_interests for select to authenticated
  using (
    user_id = auth.uid()
    or not public.is_blocked(auth.uid(), user_id)
  );

create policy "user_interests_manage_own"
  on public.user_interests for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Follows & blocks
-- ---------------------------------------------------------------------------
create policy "follows_select_visible"
  on public.follows for select to authenticated
  using (
    not public.is_blocked(auth.uid(), follower_id)
    and not public.is_blocked(auth.uid(), following_id)
  );

create policy "follows_insert_own"
  on public.follows for insert to authenticated
  with check (
    follower_id = auth.uid()
    and not public.is_blocked(auth.uid(), following_id)
  );

create policy "follows_delete_own"
  on public.follows for delete to authenticated
  using (follower_id = auth.uid());

create policy "blocks_select_own"
  on public.blocks for select to authenticated
  using (blocker_id = auth.uid() or public.is_staff());

create policy "blocks_manage_own"
  on public.blocks for insert to authenticated
  with check (blocker_id = auth.uid());

create policy "blocks_delete_own"
  on public.blocks for delete to authenticated
  using (blocker_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Chat groups & members
-- ---------------------------------------------------------------------------
create policy "chat_groups_select_member"
  on public.chat_groups for select to authenticated
  using (public.is_active_group_member(id) or public.is_staff());

create policy "chat_groups_insert_auth"
  on public.chat_groups for insert to authenticated
  with check (created_by = auth.uid());

create policy "chat_groups_update_host"
  on public.chat_groups for update to authenticated
  using (public.is_group_host(id) or public.is_staff());

create policy "group_members_select_member"
  on public.group_members for select to authenticated
  using (
    user_id = auth.uid()
    or public.is_active_group_member(group_id)
    or public.is_staff()
  );

create policy "group_members_update_self_or_host"
  on public.group_members for update to authenticated
  using (user_id = auth.uid() or public.is_group_host(group_id) or public.is_staff());

-- ---------------------------------------------------------------------------
-- Plans, destinations, itinerary & participants
-- ---------------------------------------------------------------------------
create policy "plans_select_visible"
  on public.plans for select to authenticated
  using (public.can_view_plan(id));

create policy "plans_insert_host"
  on public.plans for insert to authenticated
  with check (
    host_id = auth.uid()
    and (group_id is null or public.is_active_group_member(group_id))
  );

create policy "plans_update_host"
  on public.plans for update to authenticated
  using (host_id = auth.uid() or public.is_staff())
  with check (host_id = auth.uid() or public.is_staff());

create policy "plans_delete_draft_host"
  on public.plans for delete to authenticated
  using ((host_id = auth.uid() and status = 'draft') or public.is_staff());

create policy "trip_destinations_select"
  on public.trip_destinations for select to authenticated
  using (public.can_view_plan(plan_id));

create policy "trip_destinations_write_host"
  on public.trip_destinations for all to authenticated
  using (public.is_plan_host(plan_id) or public.is_staff())
  with check (public.is_plan_host(plan_id) or public.is_staff());

create policy "trip_itinerary_select"
  on public.trip_itinerary_items for select to authenticated
  using (public.can_view_plan(plan_id));

create policy "trip_itinerary_write_host"
  on public.trip_itinerary_items for all to authenticated
  using (public.is_plan_host(plan_id) or public.is_staff())
  with check (public.is_plan_host(plan_id) or public.is_staff());

create policy "plan_participants_select_visible"
  on public.plan_participants for select to authenticated
  using (
    user_id = auth.uid()
    or public.is_plan_host(plan_id)
    or public.can_view_plan(plan_id)
  );

-- ---------------------------------------------------------------------------
-- Posts, likes, saves
-- ---------------------------------------------------------------------------
create policy "posts_select_visible"
  on public.posts for select to authenticated
  using (
    author_id = auth.uid()
    or public.is_staff()
    or (status = 'active' and not public.is_blocked(auth.uid(), author_id))
  );

create policy "posts_insert_own"
  on public.posts for insert to authenticated
  with check (author_id = auth.uid());

create policy "posts_update_own_or_staff"
  on public.posts for update to authenticated
  using (author_id = auth.uid() or public.is_staff());

create policy "posts_delete_own_or_staff"
  on public.posts for delete to authenticated
  using (author_id = auth.uid() or public.is_staff());

create policy "post_likes_select"
  on public.post_likes for select to authenticated
  using (true);

create policy "post_likes_manage_own"
  on public.post_likes for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy "post_saves_manage_own"
  on public.post_saves for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Messages (only active group members)
-- ---------------------------------------------------------------------------
create policy "messages_select_active_member"
  on public.messages for select to authenticated
  using (public.is_active_group_member(group_id) or public.is_staff());

create policy "messages_insert_active_member"
  on public.messages for insert to authenticated
  with check (
    public.is_active_group_member(group_id)
    and sender_id = auth.uid()
    and type in ('text', 'image')
  );

create policy "messages_delete_sender_or_host"
  on public.messages for delete to authenticated
  using (
    sender_id = auth.uid()
    or public.is_group_host(group_id)
    or public.is_staff()
  );

-- ---------------------------------------------------------------------------
-- Notifications, preferences & push tokens
-- ---------------------------------------------------------------------------
create policy "notifications_select_own"
  on public.notifications for select to authenticated
  using (user_id = auth.uid());

create policy "notifications_update_own"
  on public.notifications for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy "notification_preferences_manage_own"
  on public.notification_preferences for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy "push_tokens_manage_own"
  on public.push_tokens for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Reports (Admin Panel queue)
-- ---------------------------------------------------------------------------
create policy "reports_insert_own"
  on public.reports for insert to authenticated
  with check (reporter_id = auth.uid());

create policy "reports_select_staff_or_own"
  on public.reports for select to authenticated
  using (public.is_staff() or reporter_id = auth.uid());

create policy "reports_update_staff"
  on public.reports for update to authenticated
  using (public.is_staff())
  with check (public.is_staff());

-- ---------------------------------------------------------------------------
-- Recent searches
-- ---------------------------------------------------------------------------
create policy "recent_searches_manage_own"
  on public.recent_searches for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Atomic RPC: Publish a plan (creates or reuses persistent chat group)
-- ---------------------------------------------------------------------------
create or replace function public.publish_plan(p_plan_id uuid)
returns public.plans
language plpgsql
security definer
set search_path = public
as $$
declare
  v_plan public.plans;
  v_group_id uuid;
  v_is_reused_group boolean := false;
begin
  select * into v_plan
  from public.plans
  where id = p_plan_id
  for update;

  if not found then
    raise exception 'Plan not found';
  end if;

  if v_plan.host_id <> auth.uid() then
    raise exception 'Only the host can publish this plan';
  end if;

  if v_plan.status <> 'draft' then
    return v_plan;
  end if;

  if v_plan.group_id is null then
    insert into public.chat_groups (name, cover_url, created_by, origin_plan_id)
    values (v_plan.title, v_plan.cover_url, v_plan.host_id, v_plan.id)
    returning id into v_group_id;

    insert into public.group_members (group_id, user_id, role)
    values (v_group_id, v_plan.host_id, 'host')
    on conflict (group_id, user_id) do update set role = 'host', left_at = null;
  else
    v_group_id := v_plan.group_id;
    v_is_reused_group := true;
    if not public.is_active_group_member(v_group_id, v_plan.host_id) then
      raise exception 'You must be an active member of this group to create a plan in it';
    end if;
  end if;

  update public.plans
  set status = 'published', group_id = v_group_id
  where id = v_plan.id
  returning * into v_plan;

  -- Host counts as confirmed participant
  insert into public.plan_participants (plan_id, user_id, status)
  values (v_plan.id, v_plan.host_id, 'confirmed')
  on conflict (plan_id, user_id) do update set status = 'confirmed';

  if v_is_reused_group then
    insert into public.messages (group_id, plan_id, sender_id, type, body)
    values (v_group_id, v_plan.id, v_plan.host_id, 'plan_card', v_plan.title);

    insert into public.notifications (user_id, category, type, actor_id, target_type, target_id, title, body)
    select gm.user_id, 'plans', 'new_plan_in_group', v_plan.host_id, 'plan', v_plan.id,
           'New plan in your group', v_plan.title
    from public.group_members gm
    where gm.group_id = v_group_id
      and gm.left_at is null
      and gm.user_id <> v_plan.host_id;
  else
    insert into public.messages (group_id, plan_id, type, body)
    values (v_group_id, v_plan.id, 'system', 'Plan created: ' || v_plan.title);
  end if;

  return v_plan;
end;
$$;

-- ---------------------------------------------------------------------------
-- Atomic RPC: Join or request to join a plan (enforces capacity safely)
-- ---------------------------------------------------------------------------
create or replace function public.join_or_request_plan(p_plan_id uuid)
returns public.participation_status
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_plan public.plans;
  v_existing public.participation_status;
  v_confirmed_count integer;
  v_next_status public.participation_status;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  -- Lock plan row so simultaneous joins cannot exceed capacity
  select * into v_plan
  from public.plans
  where id = p_plan_id
  for update;

  if not found or v_plan.status <> 'published' then
    raise exception 'Plan is not available to join';
  end if;

  if public.is_blocked(v_plan.host_id, v_uid) then
    raise exception 'Cannot join this plan';
  end if;

  select status into v_existing
  from public.plan_participants
  where plan_id = p_plan_id and user_id = v_uid;

  if v_existing = 'confirmed' then
    return 'confirmed';
  end if;

  if v_existing = 'removed' then
    raise exception 'You were removed from this plan';
  end if;

  if v_plan.visibility = 'private'
     and v_existing is distinct from 'invited'
     and (v_plan.group_id is null or not public.is_active_group_member(v_plan.group_id, v_uid)) then
    raise exception 'This plan is private';
  end if;

  if v_plan.approval_mode = 'auto' or v_existing = 'invited' then
    select count(*) into v_confirmed_count
    from public.plan_participants
    where plan_id = p_plan_id and status = 'confirmed';

    if v_confirmed_count >= v_plan.capacity then
      raise exception 'This plan is full';
    end if;

    v_next_status := 'confirmed';
  else
    v_next_status := 'pending';
  end if;

  insert into public.plan_participants (plan_id, user_id, status)
  values (p_plan_id, v_uid, v_next_status)
  on conflict (plan_id, user_id) do update set status = v_next_status;

  if v_next_status = 'confirmed' and v_plan.group_id is not null then
    insert into public.group_members (group_id, user_id, role, left_at)
    values (v_plan.group_id, v_uid, 'member', null)
    on conflict (group_id, user_id) do update set left_at = null;

    insert into public.messages (group_id, plan_id, type, body)
    values (
      v_plan.group_id,
      v_plan.id,
      'system',
      coalesce((select name from public.profiles where id = v_uid), 'Someone') || ' joined the plan.'
    );
  elsif v_next_status = 'pending' then
    insert into public.notifications (user_id, category, type, actor_id, target_type, target_id, title, body)
    values (v_plan.host_id, 'plans', 'join_request', v_uid, 'plan', v_plan.id, 'New join request', v_plan.title);
  end if;

  return v_next_status;
end;
$$;

-- ---------------------------------------------------------------------------
-- Atomic RPC: Host approves, rejects, or removes a participant
-- ---------------------------------------------------------------------------
create or replace function public.review_plan_participant(
  p_plan_id uuid,
  p_user_id uuid,
  p_decision text
)
returns public.participation_status
language plpgsql
security definer
set search_path = public
as $$
declare
  v_plan public.plans;
  v_confirmed_count integer;
  v_next_status public.participation_status;
begin
  select * into v_plan
  from public.plans
  where id = p_plan_id
  for update;

  if not found or v_plan.host_id <> auth.uid() then
    raise exception 'Only the host can manage participants';
  end if;

  if p_user_id = v_plan.host_id then
    raise exception 'Host cannot remove themselves';
  end if;

  if p_decision = 'approve' then
    select count(*) into v_confirmed_count
    from public.plan_participants
    where plan_id = p_plan_id and status = 'confirmed';

    if v_confirmed_count >= v_plan.capacity then
      raise exception 'This plan is full';
    end if;

    v_next_status := 'confirmed';

    if v_plan.group_id is not null then
      insert into public.group_members (group_id, user_id, role, left_at)
      values (v_plan.group_id, p_user_id, 'member', null)
      on conflict (group_id, user_id) do update set left_at = null;

      insert into public.messages (group_id, plan_id, type, body)
      values (
        v_plan.group_id,
        v_plan.id,
        'system',
        coalesce((select name from public.profiles where id = p_user_id), 'Someone') || ' joined the plan.'
      );
    end if;

    insert into public.notifications (user_id, category, type, actor_id, target_type, target_id, title, body)
    values (p_user_id, 'plans', 'join_approved', auth.uid(), 'plan', v_plan.id, 'Request approved', v_plan.title);

  elsif p_decision = 'reject' then
    v_next_status := 'rejected';

    insert into public.notifications (user_id, category, type, actor_id, target_type, target_id, title, body)
    values (p_user_id, 'plans', 'join_rejected', auth.uid(), 'plan', v_plan.id, 'Request declined', v_plan.title);

  elsif p_decision = 'remove' then
    v_next_status := 'removed';

    if v_plan.group_id is not null then
      update public.group_members
      set left_at = timezone('utc', now())
      where group_id = v_plan.group_id and user_id = p_user_id and role <> 'host';
    end if;

    insert into public.notifications (user_id, category, type, actor_id, target_type, target_id, title, body)
    values (p_user_id, 'plans', 'participant_removed', auth.uid(), 'plan', v_plan.id, 'Removed from plan', v_plan.title);

  else
    raise exception 'Invalid decision: %', p_decision;
  end if;

  insert into public.plan_participants (plan_id, user_id, status)
  values (p_plan_id, p_user_id, v_next_status)
  on conflict (plan_id, user_id) do update set status = v_next_status;

  return v_next_status;
end;
$$;

-- ---------------------------------------------------------------------------
-- Storage buckets
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values
  ('avatars', 'avatars', true),
  ('post-media', 'post-media', true),
  ('plan-covers', 'plan-covers', true),
  ('chat-media', 'chat-media', false)
on conflict (id) do nothing;

create policy "public_media_read"
  on storage.objects for select
  using (bucket_id in ('avatars', 'post-media', 'plan-covers'));

create policy "user_media_upload"
  on storage.objects for insert to authenticated
  with check (
    bucket_id in ('avatars', 'post-media', 'plan-covers')
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "user_media_delete_own"
  on storage.objects for delete to authenticated
  using (
    bucket_id in ('avatars', 'post-media', 'plan-covers')
    and (storage.foldername(name))[1] = auth.uid()::text
  );

create policy "chat_media_member_read"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'chat-media'
    and (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and public.is_active_group_member(((storage.foldername(name))[1])::uuid)
  );

create policy "chat_media_member_upload"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'chat-media'
    and (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and public.is_active_group_member(((storage.foldername(name))[1])::uuid)
  );

-- ---------------------------------------------------------------------------
-- Realtime subscriptions
-- ---------------------------------------------------------------------------
alter publication supabase_realtime add table public.messages;
alter publication supabase_realtime add table public.notifications;
