-- Step 9: MinGo Admin Panel — RBAC tightening, immutable audit logs,
-- privacy-scoped message context RPC, and atomic moderation/analytics RPCs.

-- 1. Add moderation_notice notification type for user-facing enforcement notices
alter type public.notification_type add value if not exists 'moderation_notice';

-- 2. Admin-only role check (distinct from is_staff() which includes moderators)
create or replace function public.is_admin(p_user_id uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = p_user_id
      and role = 'admin'
      and status = 'active'
  );
$$;

-- 3. Immutable staff audit log
create table if not exists public.admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles (id) on delete set null,
  actor_role public.user_role not null,
  action text not null,
  target_type public.report_target_type not null,
  target_id uuid not null,
  reason text not null check (char_length(reason) between 3 and 500),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_admin_audit_logs_created_at
  on public.admin_audit_logs (created_at desc);

create index if not exists idx_admin_audit_logs_target
  on public.admin_audit_logs (target_type, target_id);

alter table public.admin_audit_logs enable row level security;

-- Read-only for staff; zero client INSERT/UPDATE/DELETE policies.
drop policy if exists "admin_audit_logs_select_staff" on public.admin_audit_logs;
create policy "admin_audit_logs_select_staff"
  on public.admin_audit_logs for select
  to authenticated
  using (public.is_staff());

-- 4. Tighten profiles_update_own:
--    - Members can update only their own non-privileged profile fields.
--    - Moderators CANNOT mutate any user's role or status.
--    - Admins can update status via admin_set_user_status (role stays SQL/service-role only).
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (
    (
      id = auth.uid()
      and role = public.current_user_role()
      and status = public.current_user_status()
    )
    or (
      public.is_admin()
      and role = (select p.role from public.profiles p where p.id = profiles.id)
    )
  );

-- 5. Tighten messages_select_active_member:
--    Remove broad `or public.is_staff()` read access to private group chats.
--    Staff must use get_reported_message_context(p_report_id) for +/- 5 message review.
drop policy if exists "messages_select_active_member" on public.messages;
create policy "messages_select_active_member"
  on public.messages for select
  to authenticated
  using (public.is_active_group_member(group_id));

-- Allow staff to inspect reported private plans inside the moderation queue.
drop policy if exists "plans_select_visible" on public.plans;
create policy "plans_select_visible"
  on public.plans for select
  to authenticated
  using (public.can_view_plan(id) or public.is_staff());

-- 6. Privacy-scoped message context RPC (+/- 5 surrounding messages only)
create or replace function public.get_reported_message_context(p_report_id uuid)
returns table (
  id uuid,
  group_id uuid,
  sender_id uuid,
  sender_name text,
  sender_username text,
  type public.message_type,
  body text,
  media_url text,
  created_at timestamptz,
  is_reported boolean
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_report record;
  v_target record;
begin
  if not public.is_staff() then
    raise exception 'Staff authorization required';
  end if;

  select r.id, r.target_type, r.target_id
    into v_report
  from public.reports r
  where r.id = p_report_id;

  if v_report is null or v_report.target_type <> 'message' then
    raise exception 'Message report not found';
  end if;

  select m.id, m.group_id, m.created_at
    into v_target
  from public.messages m
  where m.id = v_report.target_id;

  if v_target is null then
    return;
  end if;

  return query
  with before_msgs as (
    select m.id, m.group_id, m.sender_id, m.type, m.body, m.media_url, m.created_at
    from public.messages m
    where m.group_id = v_target.group_id
      and (m.created_at < v_target.created_at or (m.created_at = v_target.created_at and m.id < v_target.id))
    order by m.created_at desc, m.id desc
    limit 5
  ),
  target_msg as (
    select m.id, m.group_id, m.sender_id, m.type, m.body, m.media_url, m.created_at
    from public.messages m
    where m.id = v_target.id
  ),
  after_msgs as (
    select m.id, m.group_id, m.sender_id, m.type, m.body, m.media_url, m.created_at
    from public.messages m
    where m.group_id = v_target.group_id
      and (m.created_at > v_target.created_at or (m.created_at = v_target.created_at and m.id > v_target.id))
    order by m.created_at asc, m.id asc
    limit 5
  ),
  window_msgs as (
    select * from before_msgs
    union all
    select * from target_msg
    union all
    select * from after_msgs
  )
  select
    w.id,
    w.group_id,
    w.sender_id,
    coalesce(p.name, 'Deleted member') as sender_name,
    coalesce(p.username, 'deleted') as sender_username,
    w.type,
    w.body,
    w.media_url,
    w.created_at,
    (w.id = v_target.id) as is_reported
  from window_msgs w
  left join public.profiles p on p.id = w.sender_id
  order by w.created_at asc, w.id asc;
end;
$$;

-- 7. Resolve all open/in_review reports grouped by target
create or replace function public.admin_resolve_report_target(
  p_target_type public.report_target_type,
  p_target_id uuid,
  p_status public.report_status,
  p_note text
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor_role public.user_role;
  v_count integer;
begin
  if not public.is_staff() then
    raise exception 'Staff authorization required';
  end if;
  if p_note is null or char_length(trim(p_note)) < 3 then
    raise exception 'Resolution note must be at least 3 characters';
  end if;
  if p_status not in ('in_review', 'actioned', 'dismissed') then
    raise exception 'Invalid target report status';
  end if;

  select role into v_actor_role from public.profiles where id = auth.uid();

  update public.reports
  set
    status = p_status,
    reviewed_by = auth.uid(),
    resolution_note = trim(p_note),
    resolved_at = case when p_status in ('actioned', 'dismissed') then timezone('utc', now()) else null end
  where target_type = p_target_type
    and target_id = p_target_id
    and status in ('open', 'in_review');

  get diagnostics v_count = row_count;

  insert into public.admin_audit_logs (actor_id, actor_role, action, target_type, target_id, reason, metadata)
  values (
    auth.uid(),
    v_actor_role,
    'resolve_reports_' || p_status::text,
    p_target_type,
    p_target_id,
    trim(p_note),
    jsonb_build_object('resolved_count', v_count)
  );

  return v_count;
end;
$$;

-- 8. Moderator/Admin: hide, restore, or delete a post + notify author (never reporter identity)
create or replace function public.admin_set_post_status(
  p_post_id uuid,
  p_status public.post_status,
  p_reason text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor_role public.user_role;
  v_author_id uuid;
begin
  if not public.is_staff() then
    raise exception 'Staff authorization required';
  end if;
  if p_reason is null or char_length(trim(p_reason)) < 3 then
    raise exception 'Reason must be at least 3 characters';
  end if;

  select author_id into v_author_id from public.posts where id = p_post_id for update;
  if v_author_id is null then
    raise exception 'Post not found';
  end if;

  select role into v_actor_role from public.profiles where id = auth.uid();

  update public.posts
  set status = p_status
  where id = p_post_id;

  insert into public.admin_audit_logs (actor_id, actor_role, action, target_type, target_id, reason)
  values (auth.uid(), v_actor_role, 'post_' || p_status::text, 'post', p_post_id, trim(p_reason));

  if p_status in ('hidden', 'deleted') then
    insert into public.notifications (user_id, category, type, target_type, target_id, title, body)
    values (
      v_author_id,
      'social',
      'moderation_notice',
      'post',
      p_post_id,
      case when p_status = 'hidden' then 'Post hidden by moderation' else 'Post removed by moderation' end,
      'Reason: ' || trim(p_reason)
    );
  end if;
end;
$$;

-- 9. Moderator/Admin: cancel violating plan + notify host & participants + post group system message
create or replace function public.admin_cancel_plan(
  p_plan_id uuid,
  p_reason text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor_role public.user_role;
  v_plan record;
begin
  if not public.is_staff() then
    raise exception 'Staff authorization required';
  end if;
  if p_reason is null or char_length(trim(p_reason)) < 3 then
    raise exception 'Reason must be at least 3 characters';
  end if;

  select id, title, host_id, group_id, status
    into v_plan
  from public.plans
  where id = p_plan_id
  for update;

  if v_plan is null then
    raise exception 'Plan not found';
  end if;

  select role into v_actor_role from public.profiles where id = auth.uid();

  update public.plans
  set status = 'cancelled', updated_at = timezone('utc', now())
  where id = p_plan_id;

  if v_plan.group_id is not null then
    insert into public.messages (group_id, plan_id, type, body)
    values (
      v_plan.group_id,
      v_plan.id,
      'system',
      'Plan "' || v_plan.title || '" was cancelled by MinGo moderation.'
    );
  end if;

  insert into public.notifications (user_id, category, type, target_type, target_id, title, body)
  select distinct uid, 'plans'::public.notification_category, 'moderation_notice'::public.notification_type, 'plan'::public.report_target_type, v_plan.id,
    'Plan cancelled by moderation',
    '"' || v_plan.title || '" was cancelled. Reason: ' || trim(p_reason)
  from (
    select v_plan.host_id as uid
    union
    select pp.user_id as uid
    from public.plan_participants pp
    where pp.plan_id = v_plan.id
      and pp.status = 'confirmed'
  ) recipients;

  insert into public.admin_audit_logs (actor_id, actor_role, action, target_type, target_id, reason)
  values (auth.uid(), v_actor_role, 'plan_cancelled', 'plan', p_plan_id, trim(p_reason));
end;
$$;

-- 10. Moderator/Admin: issue formal warning to a user
create or replace function public.admin_warn_user(
  p_user_id uuid,
  p_reason text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor_role public.user_role;
begin
  if not public.is_staff() then
    raise exception 'Staff authorization required';
  end if;
  if p_reason is null or char_length(trim(p_reason)) < 3 then
    raise exception 'Reason must be at least 3 characters';
  end if;
  if not exists (select 1 from public.profiles where id = p_user_id) then
    raise exception 'User not found';
  end if;

  select role into v_actor_role from public.profiles where id = auth.uid();

  insert into public.notifications (user_id, category, type, target_type, target_id, title, body)
  values (
    p_user_id,
    'social',
    'moderation_notice',
    'user',
    p_user_id,
    'Community guidelines notice',
    trim(p_reason)
  );

  insert into public.admin_audit_logs (actor_id, actor_role, action, target_type, target_id, reason)
  values (auth.uid(), v_actor_role, 'user_warned', 'user', p_user_id, trim(p_reason));
end;
$$;

-- 11. Admin-only: suspend or reinstate an account (auto-cancels upcoming hosted plans on suspend)
create or replace function public.admin_set_user_status(
  p_user_id uuid,
  p_status public.account_status,
  p_reason text
)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_plan record;
  v_cancelled_plans integer := 0;
begin
  if not public.is_admin() then
    raise exception 'Admin authorization required';
  end if;
  if p_status not in ('active', 'suspended') then
    raise exception 'Only active or suspended status can be set here';
  end if;
  if p_reason is null or char_length(trim(p_reason)) < 3 then
    raise exception 'Reason must be at least 3 characters';
  end if;
  if p_user_id = auth.uid() then
    raise exception 'You cannot change your own account status';
  end if;

  perform 1 from public.profiles where id = p_user_id for update;
  if not found then
    raise exception 'User not found';
  end if;

  update public.profiles
  set status = p_status, updated_at = timezone('utc', now())
  where id = p_user_id;

  if p_status = 'suspended' then
    for v_plan in
      select id, title, group_id
      from public.plans
      where host_id = p_user_id
        and status = 'published'
        and end_at > timezone('utc', now())
      for update
    loop
      update public.plans set status = 'cancelled', updated_at = timezone('utc', now()) where id = v_plan.id;
      v_cancelled_plans := v_cancelled_plans + 1;

      if v_plan.group_id is not null then
        insert into public.messages (group_id, plan_id, type, body)
        values (
          v_plan.group_id,
          v_plan.id,
          'system',
          'Plan "' || v_plan.title || '" was cancelled because the host account is unavailable.'
        );
      end if;

      insert into public.notifications (user_id, category, type, target_type, target_id, title, body)
      select pp.user_id, 'plans', 'plan_cancelled', 'plan', v_plan.id,
        'Plan cancelled',
        '"' || v_plan.title || '" was cancelled because the host account was suspended.'
      from public.plan_participants pp
      where pp.plan_id = v_plan.id
        and pp.status = 'confirmed'
        and pp.user_id <> p_user_id;
    end loop;
  end if;

  insert into public.notifications (user_id, category, type, target_type, target_id, title, body)
  values (
    p_user_id,
    'social',
    'moderation_notice',
    'user',
    p_user_id,
    case when p_status = 'suspended' then 'Account suspended' else 'Account reinstated' end,
    'Reason: ' || trim(p_reason)
  );

  insert into public.admin_audit_logs (actor_id, actor_role, action, target_type, target_id, reason, metadata)
  values (
    auth.uid(),
    'admin',
    'user_' || p_status::text,
    'user',
    p_user_id,
    trim(p_reason),
    jsonb_build_object('cancelled_plans', v_cancelled_plans)
  );

  return v_cancelled_plans;
end;
$$;

-- 12. Staff analytics summary RPC (7d / 30d / 90d)
create or replace function public.admin_get_analytics_summary(p_days integer default 30)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_since timestamptz;
  v_result jsonb;
begin
  if not public.is_staff() then
    raise exception 'Staff authorization required';
  end if;
  if p_days not in (7, 30, 90) then
    raise exception 'Window must be 7, 30, or 90 days';
  end if;

  v_since := timezone('utc', now()) - make_interval(days => p_days);

  with days as (
    select generate_series(date_trunc('day', v_since), date_trunc('day', timezone('utc', now())), interval '1 day')::date as d
  ),
  daily_signups as (
    select created_at::date as d, count(*)::int as c
    from public.profiles
    where created_at >= v_since
    group by 1
  ),
  daily_plans as (
    select created_at::date as d, count(*)::int as c
    from public.plans
    where created_at >= v_since and status <> 'draft'
    group by 1
  ),
  top_cities as (
    select
      coalesce(nullif(trim(city), ''), 'Unspecified') as city,
      count(*)::int as users,
      coalesce((
        select count(*)::int
        from public.plans pl
        where lower(trim(pl.meeting_point_city)) = lower(trim(coalesce(nullif(p.city, ''), 'Unspecified')))
          and pl.status <> 'draft'
      ), 0) as plans
    from public.profiles p
    where p.status = 'active'
    group by 1
    order by users desc, plans desc
    limit 10
  )
  select jsonb_build_object(
    'windowDays', p_days,
    'totalUsers', (select count(*)::int from public.profiles where status <> 'deleted'),
    'activeUsers', (select count(*)::int from public.profiles where status = 'active' and updated_at >= v_since),
    'onboardingRate', (
      select case when count(*) = 0 then 0 else round((count(*) filter (where onboarding_completed))::numeric * 100 / count(*), 1) end
      from public.profiles where status <> 'deleted'
    ),
    'plansCreated', (select count(*)::int from public.plans where created_at >= v_since and status <> 'draft'),
    'joinRate', (
      select case when count(*) = 0 then 0 else round((count(*) filter (where exists (
        select 1 from public.plan_participants pp where pp.plan_id = pl.id and pp.user_id <> pl.host_id and pp.status = 'confirmed'
      )))::numeric * 100 / count(*), 1) end
      from public.plans pl where pl.created_at >= v_since and pl.status <> 'draft'
    ),
    'openReports', (select count(*)::int from public.reports where status in ('open', 'in_review')),
    'reportsPer100Plans', (
      select case when pl_cnt = 0 then 0 else round((rep_cnt::numeric * 100) / pl_cnt, 1) end
      from (
        select
          (select count(*) from public.reports where created_at >= v_since) as rep_cnt,
          (select count(*) from public.plans where created_at >= v_since and status <> 'draft') as pl_cnt
      ) s
    ),
    'series', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'date', to_char(days.d, 'YYYY-MM-DD'),
        'signups', coalesce(ds.c, 0),
        'plans', coalesce(dp.c, 0)
      ) order by days.d), '[]'::jsonb)
      from days
      left join daily_signups ds on ds.d = days.d
      left join daily_plans dp on dp.d = days.d
    ),
    'topCities', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'city', city,
        'users', users,
        'plans', plans
      )), '[]'::jsonb)
      from top_cities
    )
  ) into v_result;

  return v_result;
end;
$$;

-- 13. Explicit execute grants (revoke from anon, grant to authenticated)
revoke execute on function public.is_admin(uuid) from anon;
revoke execute on function public.get_reported_message_context(uuid) from anon;
revoke execute on function public.admin_resolve_report_target(public.report_target_type, uuid, public.report_status, text) from anon;
revoke execute on function public.admin_set_post_status(uuid, public.post_status, text) from anon;
revoke execute on function public.admin_cancel_plan(uuid, text) from anon;
revoke execute on function public.admin_warn_user(uuid, text) from anon;
revoke execute on function public.admin_set_user_status(uuid, public.account_status, text) from anon;
revoke execute on function public.admin_get_analytics_summary(integer) from anon;

grant execute on function public.is_admin(uuid) to authenticated;
grant execute on function public.get_reported_message_context(uuid) to authenticated;
grant execute on function public.admin_resolve_report_target(public.report_target_type, uuid, public.report_status, text) to authenticated;
grant execute on function public.admin_set_post_status(uuid, public.post_status, text) to authenticated;
grant execute on function public.admin_cancel_plan(uuid, text) to authenticated;
grant execute on function public.admin_warn_user(uuid, text) to authenticated;
grant execute on function public.admin_set_user_status(uuid, public.account_status, text) to authenticated;
grant execute on function public.admin_get_analytics_summary(integer) to authenticated;
