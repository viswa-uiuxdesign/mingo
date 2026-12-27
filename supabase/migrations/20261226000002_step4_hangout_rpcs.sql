-- Step 4 Hangout & Joining atomic RPCs
-- * leave_plan(): lets a confirmed/pending/invited participant withdraw safely
-- * cancel_plan(): host-only cancellation with notifications + system chat message
-- * invite_to_plan(): host-only invite enforcing block rules

create or replace function public.leave_plan(p_plan_id uuid)
returns public.participation_status
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_plan public.plans;
  v_existing public.participation_status;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  select * into v_plan
  from public.plans
  where id = p_plan_id
  for update;

  if not found then
    raise exception 'Plan not found';
  end if;

  if v_plan.host_id = v_uid then
    raise exception 'Hosts cannot leave their own plan. Cancel the plan instead.';
  end if;

  select status into v_existing
  from public.plan_participants
  where plan_id = p_plan_id and user_id = v_uid;

  if not found or v_existing in ('left', 'removed', 'rejected') then
    return coalesce(v_existing, 'left');
  end if;

  update public.plan_participants
  set status = 'left'
  where plan_id = p_plan_id and user_id = v_uid;

  if v_existing = 'confirmed' and v_plan.group_id is not null then
    update public.group_members
    set left_at = timezone('utc', now())
    where group_id = v_plan.group_id
      and user_id = v_uid
      and role <> 'host';

    insert into public.messages (group_id, plan_id, type, body)
    values (
      v_plan.group_id,
      v_plan.id,
      'system',
      coalesce((select name from public.profiles where id = v_uid), 'Someone') || ' left the plan.'
    );
  end if;

  return 'left';
end;
$$;

create or replace function public.cancel_plan(p_plan_id uuid)
returns public.plans
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_plan public.plans;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  select * into v_plan
  from public.plans
  where id = p_plan_id
  for update;

  if not found then
    raise exception 'Plan not found';
  end if;

  if v_plan.host_id <> v_uid then
    raise exception 'Only the host can cancel this plan';
  end if;

  if v_plan.status = 'cancelled' then
    return v_plan;
  end if;

  update public.plans
  set status = 'cancelled'
  where id = p_plan_id
  returning * into v_plan;

  insert into public.notifications (user_id, category, type, actor_id, target_type, target_id, title, body)
  select
    pp.user_id,
    'plans',
    'plan_cancelled',
    v_uid,
    'plan',
    v_plan.id,
    'Plan cancelled',
    v_plan.title || ' was cancelled by the host.'
  from public.plan_participants pp
  where pp.plan_id = v_plan.id
    and pp.status in ('confirmed', 'pending', 'invited')
    and pp.user_id <> v_uid;

  if v_plan.group_id is not null then
    insert into public.messages (group_id, plan_id, type, body)
    values (
      v_plan.group_id,
      v_plan.id,
      'system',
      'Plan cancelled: ' || v_plan.title
    );
  end if;

  return v_plan;
end;
$$;

create or replace function public.invite_to_plan(p_plan_id uuid, p_user_id uuid)
returns public.participation_status
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_plan public.plans;
  v_existing public.participation_status;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  select * into v_plan
  from public.plans
  where id = p_plan_id
  for update;

  if not found or v_plan.host_id <> v_uid then
    raise exception 'Only the host can invite people to this plan';
  end if;

  if v_plan.status <> 'published' then
    raise exception 'Only published plans can send invites';
  end if;

  if p_user_id = v_uid then
    raise exception 'You are already the host of this plan';
  end if;

  if public.is_blocked(v_uid, p_user_id) then
    raise exception 'Cannot invite this user';
  end if;

  select status into v_existing
  from public.plan_participants
  where plan_id = p_plan_id and user_id = p_user_id;

  if v_existing in ('confirmed', 'pending') then
    return v_existing;
  end if;

  insert into public.plan_participants (plan_id, user_id, status)
  values (p_plan_id, p_user_id, 'invited')
  on conflict (plan_id, user_id) do update set status = 'invited';

  insert into public.notifications (user_id, category, type, actor_id, target_type, target_id, title, body)
  values (p_user_id, 'invites', 'plan_invite', v_uid, 'plan', v_plan.id, 'Plan invitation', v_plan.title);

  return 'invited';
end;
$$;
