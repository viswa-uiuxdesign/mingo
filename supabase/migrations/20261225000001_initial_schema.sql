-- MinGo initial database schema
-- Decisions applied:
--   * Multi-city / global (no city lock)
--   * No budget field in MVP
--   * No ID verification or global minimum age requirement
--   * Persistent chat_groups decoupled from individual plans so chats stay open
--     after a plan ends and can spawn new plans in the same group
--   * Reports queue included from day 1 for the future Admin Panel

create extension if not exists "pgcrypto";
create extension if not exists "citext";

-- ---------------------------------------------------------------------------
-- Enum types
-- ---------------------------------------------------------------------------
create type public.user_role as enum ('member', 'moderator', 'admin');
create type public.account_status as enum ('active', 'suspended', 'deleted');
create type public.plan_type as enum ('hangout', 'trip');
create type public.plan_visibility as enum ('public', 'private');
create type public.plan_approval_mode as enum ('auto', 'host');
create type public.plan_status as enum ('draft', 'published', 'cancelled', 'completed');
create type public.participation_status as enum (
  'invited',
  'pending',
  'confirmed',
  'rejected',
  'left',
  'removed'
);
create type public.group_status as enum ('active', 'archived');
create type public.group_member_role as enum ('host', 'member');
create type public.message_type as enum ('text', 'image', 'system', 'plan_card');
create type public.post_status as enum ('active', 'hidden', 'deleted');
create type public.notification_category as enum ('social', 'plans', 'invites');
create type public.notification_type as enum (
  'new_follower',
  'join_request',
  'join_approved',
  'join_rejected',
  'plan_invite',
  'plan_updated',
  'plan_cancelled',
  'new_plan_in_group',
  'participant_removed',
  'post_like'
);
create type public.report_target_type as enum ('user', 'post', 'plan', 'message');
create type public.report_status as enum ('open', 'in_review', 'actioned', 'dismissed');

-- ---------------------------------------------------------------------------
-- Utility trigger for updated_at
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Profiles & Onboarding
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null default '',
  username citext unique,
  avatar_url text,
  bio text check (bio is null or char_length(bio) <= 240),
  city text,
  -- Coarse city-level coordinates only (exact user GPS is never exposed)
  city_lat double precision check (city_lat is null or (city_lat >= -90 and city_lat <= 90)),
  city_lng double precision check (city_lng is null or (city_lng >= -180 and city_lng <= 180)),
  onboarding_completed boolean not null default false,
  role public.user_role not null default 'member',
  status public.account_status not null default 'active',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint username_format check (
    username is null or (
      char_length(username::text) >= 3
      and char_length(username::text) <= 24
      and username::text ~ '^[a-z0-9_]+$'
    )
  )
);

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

create table public.interests (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  label text not null,
  icon_name text,
  sort_order integer not null default 0,
  created_at timestamptz not null default timezone('utc', now())
);

create table public.user_interests (
  user_id uuid not null references public.profiles (id) on delete cascade,
  interest_id uuid not null references public.interests (id) on delete cascade,
  created_at timestamptz not null default timezone('utc', now()),
  primary key (user_id, interest_id)
);

-- ---------------------------------------------------------------------------
-- Social Graph & Safety
-- ---------------------------------------------------------------------------
create table public.follows (
  follower_id uuid not null references public.profiles (id) on delete cascade,
  following_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default timezone('utc', now()),
  primary key (follower_id, following_id),
  constraint follows_no_self check (follower_id <> following_id)
);

create index follows_following_idx on public.follows (following_id);

create table public.blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default timezone('utc', now()),
  primary key (blocker_id, blocked_id),
  constraint blocks_no_self check (blocker_id <> blocked_id)
);

create index blocks_blocked_idx on public.blocks (blocked_id);

-- ---------------------------------------------------------------------------
-- Persistent Chat Groups (decoupled from individual plans)
-- ---------------------------------------------------------------------------
create table public.chat_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 100),
  cover_url text,
  created_by uuid references public.profiles (id) on delete set null,
  origin_plan_id uuid,
  status public.group_status not null default 'active',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create trigger chat_groups_set_updated_at
before update on public.chat_groups
for each row execute function public.set_updated_at();

create table public.group_members (
  group_id uuid not null references public.chat_groups (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.group_member_role not null default 'member',
  muted_until timestamptz,
  joined_at timestamptz not null default timezone('utc', now()),
  left_at timestamptz,
  primary key (group_id, user_id)
);

create index group_members_user_active_idx
  on public.group_members (user_id)
  where left_at is null;

-- ---------------------------------------------------------------------------
-- Plans (Hangouts & Trips) — no budget or ID verification fields in MVP
-- ---------------------------------------------------------------------------
create table public.plans (
  id uuid primary key default gen_random_uuid(),
  group_id uuid references public.chat_groups (id) on delete set null,
  type public.plan_type not null,
  host_id uuid not null references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) between 3 and 80),
  description text check (description is null or char_length(description) <= 1000),
  category text not null,
  cover_url text,
  meeting_point_name text not null check (char_length(meeting_point_name) between 2 and 140),
  meeting_point_address text check (meeting_point_address is null or char_length(meeting_point_address) <= 240),
  meeting_point_city text not null check (char_length(meeting_point_city) between 2 and 100),
  meeting_point_lat double precision check (meeting_point_lat is null or (meeting_point_lat >= -90 and meeting_point_lat <= 90)),
  meeting_point_lng double precision check (meeting_point_lng is null or (meeting_point_lng >= -180 and meeting_point_lng <= 180)),
  instructions text check (instructions is null or char_length(instructions) <= 500),
  travel_type text,
  start_at timestamptz not null,
  end_at timestamptz not null,
  visibility public.plan_visibility not null default 'public',
  approval_mode public.plan_approval_mode not null default 'auto',
  capacity integer not null check (capacity between 2 and 500),
  status public.plan_status not null default 'draft',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint plans_valid_window check (end_at > start_at)
);

alter table public.chat_groups
  add constraint chat_groups_origin_plan_fk
  foreign key (origin_plan_id) references public.plans (id) on delete set null;

create index plans_discovery_idx
  on public.plans (status, visibility, start_at)
  where status = 'published';
create index plans_city_idx on public.plans (lower(meeting_point_city), start_at);
create index plans_host_idx on public.plans (host_id);
create index plans_group_idx on public.plans (group_id);

create trigger plans_set_updated_at
before update on public.plans
for each row execute function public.set_updated_at();

create table public.trip_destinations (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.plans (id) on delete cascade,
  position integer not null default 0,
  name text not null check (char_length(name) between 2 and 140),
  city text,
  lat double precision,
  lng double precision,
  created_at timestamptz not null default timezone('utc', now())
);

create index trip_destinations_plan_idx on public.trip_destinations (plan_id, position);

create table public.trip_itinerary_items (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.plans (id) on delete cascade,
  day_number integer not null check (day_number >= 1),
  start_time text,
  activity text not null check (char_length(activity) between 2 and 160),
  place_name text,
  notes text check (notes is null or char_length(notes) <= 400),
  position integer not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index trip_itinerary_plan_idx on public.trip_itinerary_items (plan_id, day_number, position);

create trigger trip_itinerary_set_updated_at
before update on public.trip_itinerary_items
for each row execute function public.set_updated_at();

create table public.plan_participants (
  plan_id uuid not null references public.plans (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  status public.participation_status not null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  primary key (plan_id, user_id)
);

create index plan_participants_user_idx on public.plan_participants (user_id, status);
create index plan_participants_plan_status_idx on public.plan_participants (plan_id, status);

create trigger plan_participants_set_updated_at
before update on public.plan_participants
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Posts, Likes & Saves
-- ---------------------------------------------------------------------------
create table public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles (id) on delete cascade,
  caption text check (caption is null or char_length(caption) <= 1000),
  media_urls jsonb not null default '[]'::jsonb,
  city text,
  place_label text,
  status public.post_status not null default 'active',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint posts_non_empty check (
    (caption is not null and char_length(btrim(caption)) > 0)
    or jsonb_array_length(media_urls) > 0
  )
);

create index posts_feed_idx on public.posts (status, created_at desc);
create index posts_author_idx on public.posts (author_id, created_at desc);

create trigger posts_set_updated_at
before update on public.posts
for each row execute function public.set_updated_at();

create table public.post_likes (
  user_id uuid not null references public.profiles (id) on delete cascade,
  post_id uuid not null references public.posts (id) on delete cascade,
  created_at timestamptz not null default timezone('utc', now()),
  primary key (user_id, post_id)
);

create table public.post_saves (
  user_id uuid not null references public.profiles (id) on delete cascade,
  post_id uuid not null references public.posts (id) on delete cascade,
  created_at timestamptz not null default timezone('utc', now()),
  primary key (user_id, post_id)
);

-- ---------------------------------------------------------------------------
-- Messages (scoped to persistent chat_groups)
-- ---------------------------------------------------------------------------
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.chat_groups (id) on delete cascade,
  plan_id uuid references public.plans (id) on delete set null,
  sender_id uuid references public.profiles (id) on delete set null,
  type public.message_type not null default 'text',
  body text check (body is null or char_length(body) <= 2000),
  media_url text,
  created_at timestamptz not null default timezone('utc', now()),
  constraint messages_payload_present check (
    (type = 'image' and media_url is not null)
    or (type in ('text', 'system', 'plan_card') and body is not null and char_length(btrim(body)) > 0)
  )
);

create index messages_group_created_idx on public.messages (group_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Notifications & Push Tokens
-- ---------------------------------------------------------------------------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  category public.notification_category not null,
  type public.notification_type not null,
  actor_id uuid references public.profiles (id) on delete set null,
  target_type text check (target_type is null or target_type in ('user', 'post', 'plan', 'group')),
  target_id uuid,
  title text not null,
  body text,
  read_at timestamptz,
  created_at timestamptz not null default timezone('utc', now())
);

create index notifications_user_idx on public.notifications (user_id, created_at desc);
create index notifications_unread_idx on public.notifications (user_id) where read_at is null;

create table public.notification_preferences (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  social_enabled boolean not null default true,
  plans_enabled boolean not null default true,
  invites_enabled boolean not null default true,
  chat_enabled boolean not null default true,
  updated_at timestamptz not null default timezone('utc', now())
);

create trigger notification_preferences_set_updated_at
before update on public.notification_preferences
for each row execute function public.set_updated_at();

create table public.push_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  token text not null unique,
  platform text not null check (platform in ('ios', 'android')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- ---------------------------------------------------------------------------
-- Reports (Admin Panel moderation queue)
-- ---------------------------------------------------------------------------
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references public.profiles (id) on delete set null,
  target_type public.report_target_type not null,
  target_id uuid not null,
  reason text not null,
  details text check (details is null or char_length(details) <= 500),
  status public.report_status not null default 'open',
  reviewed_by uuid references public.profiles (id) on delete set null,
  resolution_note text,
  created_at timestamptz not null default timezone('utc', now()),
  resolved_at timestamptz
);

create index reports_status_created_idx on public.reports (status, created_at asc);

-- ---------------------------------------------------------------------------
-- Recent searches
-- ---------------------------------------------------------------------------
create table public.recent_searches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  query text not null check (char_length(query) between 1 and 120),
  created_at timestamptz not null default timezone('utc', now())
);

create index recent_searches_user_idx on public.recent_searches (user_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Provision profile & notification preferences on signup
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, name, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;

  insert into public.notification_preferences (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();
