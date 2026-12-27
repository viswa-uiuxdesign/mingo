-- =============================================================================
-- MinGo Step 7 — Trip Helpers (TRP-1 .. TRP-5)
-- Host-only itinerary & destination RPC helpers with explicit ownership checks.
-- No budget or ID verification fields in MVP.
-- =============================================================================

create or replace function public.add_trip_itinerary_item(
  p_plan_id uuid,
  p_day_number integer,
  p_start_time text,
  p_activity text,
  p_place_name text default null,
  p_notes text default null
)
returns public.trip_itinerary_items
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_plan public.plans;
  v_pos integer;
  v_item public.trip_itinerary_items;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  select * into v_plan from public.plans where id = p_plan_id;
  if not found then
    raise exception 'Trip not found';
  end if;

  if v_plan.type <> 'trip' then
    raise exception 'Itinerary items are only supported on trips';
  end if;

  if v_plan.host_id <> v_uid and not public.is_staff() then
    raise exception 'Only the trip host can edit the itinerary';
  end if;

  if p_day_number < 1 or p_day_number > 60 then
    raise exception 'Day number must be between 1 and 60';
  end if;

  if char_length(btrim(coalesce(p_activity, ''))) < 2 then
    raise exception 'Activity name is required';
  end if;

  select coalesce(max(position), -1) + 1 into v_pos
  from public.trip_itinerary_items
  where plan_id = p_plan_id and day_number = p_day_number;

  insert into public.trip_itinerary_items (
    plan_id, day_number, start_time, activity, place_name, notes, position
  ) values (
    p_plan_id,
    p_day_number,
    nullif(btrim(p_start_time), ''),
    btrim(p_activity),
    nullif(btrim(p_place_name), ''),
    nullif(btrim(p_notes), ''),
    v_pos
  )
  returning * into v_item;

  return v_item;
end;
$$;

create or replace function public.delete_trip_itinerary_item(p_item_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_plan_id uuid;
  v_host_id uuid;
begin
  if v_uid is null then
    raise exception 'Authentication required';
  end if;

  select ti.plan_id, pl.host_id into v_plan_id, v_host_id
  from public.trip_itinerary_items ti
  join public.plans pl on pl.id = ti.plan_id
  where ti.id = p_item_id;

  if not found then
    return false;
  end if;

  if v_host_id <> v_uid and not public.is_staff() then
    raise exception 'Only the trip host can delete itinerary items';
  end if;

  delete from public.trip_itinerary_items where id = p_item_id;
  return true;
end;
$$;
