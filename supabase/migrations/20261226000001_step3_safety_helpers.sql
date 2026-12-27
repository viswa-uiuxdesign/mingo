-- Step 3 safety and profile helpers
-- * Atomic block_user() removes mutual follows inside the same transaction
-- * get_profile_summary() returns counts while enforcing block isolation

create or replace function public.block_user(p_target_id uuid)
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

  if p_target_id = v_uid then
    raise exception 'You cannot block yourself';
  end if;

  insert into public.blocks (blocker_id, blocked_id)
  values (v_uid, p_target_id)
  on conflict (blocker_id, blocked_id) do nothing;

  -- Remove follows in both directions per proposed block rule (PRF-4)
  delete from public.follows
  where (follower_id = v_uid and following_id = p_target_id)
     or (follower_id = p_target_id and following_id = v_uid);
end;
$$;

create or replace function public.unblock_user(p_target_id uuid)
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

  delete from public.blocks
  where blocker_id = v_uid and blocked_id = p_target_id;
end;
$$;

create or replace function public.get_profile_counts(p_profile_id uuid)
returns table (
  followers_count bigint,
  following_count bigint,
  plans_count bigint,
  posts_count bigint
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is not null and v_uid <> p_profile_id and public.is_blocked(v_uid, p_profile_id) then
    return query select 0::bigint, 0::bigint, 0::bigint, 0::bigint;
    return;
  end if;

  return query
  select
    (select count(*) from public.follows f where f.following_id = p_profile_id)::bigint,
    (select count(*) from public.follows f where f.follower_id = p_profile_id)::bigint,
    (select count(*) from public.plans p where p.host_id = p_profile_id and p.visibility = 'public' and p.status in ('published', 'completed'))::bigint,
    (select count(*) from public.posts po where po.author_id = p_profile_id and po.status = 'active')::bigint;
end;
$$;

-- Prevent duplicate open reports from the same user against the same target
create unique index if not exists reports_unique_open_idx
  on public.reports (reporter_id, target_type, target_id)
  where status in ('open', 'in_review') and reporter_id is not null;
