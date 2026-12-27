-- Step 5: Persistent Group Chat & Notifications RPC helpers
-- * set_group_mute(): mute/unmute an individual chat group for the caller
-- * remove_group_member(): host moderation removing a non-host member from chat
-- * mark_notifications_read(): mark single or all notifications read for caller
-- * complete_expired_plans(): marks ended plans completed while keeping chat_groups open

create or replace function public.set_group_mute(p_group_id uuid, p_muted boolean)
returns timestamptz
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_until timestamptz;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  if not public.is_active_group_member(p_group_id, v_uid) then
    raise exception 'You are not a member of this group';
  end if;

  v_until := case when p_muted then timezone('utc', now()) + interval '100 years' else null end;

  update public.group_members
  set muted_until = v_until
  where group_id = p_group_id and user_id = v_uid and left_at is null;

  return v_until;
end;
$$;

create or replace function public.remove_group_member(p_group_id uuid, p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  if not public.is_group_host(p_group_id, v_uid) then
    raise exception 'Only the group host can remove members';
  end if;

  if p_user_id = v_uid then
    raise exception 'Hosts cannot remove themselves from the group';
  end if;

  update public.group_members
  set left_at = timezone('utc', now())
  where group_id = p_group_id and user_id = p_user_id and role <> 'host';

  insert into public.messages (group_id, type, body)
  values (
    p_group_id,
    'system',
    coalesce((select name from public.profiles where id = p_user_id), 'A member') || ' was removed from the group.'
  );
end;
$$;

create or replace function public.mark_notifications_read(p_notification_id uuid default null)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_count integer;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  if p_notification_id is null then
    update public.notifications
    set read_at = timezone('utc', now())
    where user_id = v_uid and read_at is null;
  else
    update public.notifications
    set read_at = timezone('utc', now())
    where id = p_notification_id and user_id = v_uid and read_at is null;
  end if;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

create or replace function public.complete_expired_plans()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_plan record;
  v_count integer := 0;
begin
  for v_plan in
    select id, title, group_id
    from public.plans
    where status = 'published'
      and end_at < timezone('utc', now())
  loop
    update public.plans
    set status = 'completed'
    where id = v_plan.id;

    -- Group chat intentionally stays open so members can make new plans together
    if v_plan.group_id is not null then
      insert into public.messages (group_id, plan_id, type, body)
      values (
        v_plan.group_id,
        v_plan.id,
        'system',
        'Plan ended: ' || v_plan.title || '. This group chat stays open so you can create new plans together!'
      );
    end if;

    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;
