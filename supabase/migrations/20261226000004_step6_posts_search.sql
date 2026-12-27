-- Step 6: Posts & Search helper RPCs
-- * record_recent_search(): deduplicates and caps history at 10 entries per user
-- * clear_recent_searches(): clears caller's search history

create or replace function public.record_recent_search(p_query text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_clean text := btrim(coalesce(p_query, ''));
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  if char_length(v_clean) < 1 or char_length(v_clean) > 120 then
    return;
  end if;

  delete from public.recent_searches
  where user_id = v_uid and lower(query) = lower(v_clean);

  insert into public.recent_searches (user_id, query)
  values (v_uid, v_clean);

  -- Keep only the 10 most recent entries per user
  delete from public.recent_searches
  where user_id = v_uid
    and id not in (
      select id from public.recent_searches
      where user_id = v_uid
      order by created_at desc
      limit 10
    );
end;
$$;

create or replace function public.clear_recent_searches()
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

  delete from public.recent_searches where user_id = v_uid;
end;
$$;
