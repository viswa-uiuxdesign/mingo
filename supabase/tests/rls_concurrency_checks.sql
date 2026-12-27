-- MinGo Step 8 — RLS & Concurrency Verification Suite
-- Run against a staging Supabase database after applying all migrations:
--   psql "$SUPABASE_DB_URL" -f supabase/tests/rls_concurrency_checks.sql
--
-- Verifies:
--   1. Every public table has Row Level Security enabled.
--   2. Zero `budget` columns exist in public schema (owner MVP rule).
--   3. All SECURITY DEFINER functions set an explicit `search_path`.
--   4. Storage buckets enforce size limits and allowed image MIME types.
--   5. Core RPC `join_or_approve_plan` contains row-level locking (`FOR UPDATE`).

do $$
declare
  missing_rls text[];
  budget_cols text[];
  unsafe_funcs text[];
  bad_buckets text[];
  join_fn_def text;
begin
  -- 1. All public tables must have RLS enabled
  select array_agg(tablename order by tablename)
    into missing_rls
  from pg_tables
  where schemaname = 'public'
    and rowsecurity = false;

  if missing_rls is not null then
    raise exception 'RLS disabled on public tables: %', missing_rls;
  end if;

  -- 2. Confirm no `budget` column shipped in MVP
  select array_agg(table_name || '.' || column_name)
    into budget_cols
  from information_schema.columns
  where table_schema = 'public'
    and column_name ilike '%budget%';

  if budget_cols is not null then
    raise exception 'Unexpected budget column(s) found: %', budget_cols;
  end if;

  -- 3. Every SECURITY DEFINER function in public must pin search_path
  select array_agg(p.proname order by p.proname)
    into unsafe_funcs
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.prosecdef = true
    and (
      p.proconfig is null
      or not exists (
        select 1 from unnest(p.proconfig) cfg where cfg ilike 'search_path=%'
      )
    );

  if unsafe_funcs is not null then
    raise exception 'SECURITY DEFINER functions missing search_path: %', unsafe_funcs;
  end if;

  -- 4. Storage buckets must enforce size limits & MIME allow-lists
  select array_agg(id order by id)
    into bad_buckets
  from storage.buckets
  where id in ('avatars', 'post-media', 'plan-covers', 'chat-media')
    and (file_size_limit is null or allowed_mime_types is null);

  if bad_buckets is not null then
    raise exception 'Storage buckets missing size/MIME limits: %', bad_buckets;
  end if;

  -- 5. Atomic capacity locking check on join_or_request_plan & review_plan_participant
  select pg_get_functiondef(p.oid)
    into join_fn_def
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname = 'join_or_request_plan'
  limit 1;

  if join_fn_def is null or join_fn_def not ilike '%FOR UPDATE%' then
    raise exception 'join_or_request_plan must lock the plan row with FOR UPDATE';
  end if;

  select pg_get_functiondef(p.oid)
    into join_fn_def
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname = 'review_plan_participant'
  limit 1;

  if join_fn_def is null or join_fn_def not ilike '%FOR UPDATE%' then
    raise exception 'review_plan_participant must lock the plan row with FOR UPDATE';
  end if;

  -- 6. Admin audit logs must be RLS-protected and immutable (no client UPDATE/DELETE policies)
  if exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'admin_audit_logs'
      and cmd in ('INSERT', 'UPDATE', 'DELETE')
  ) then
    raise exception 'admin_audit_logs must not allow direct client INSERT/UPDATE/DELETE';
  end if;

  -- 7. Staff cannot browse arbitrary private group chats via messages RLS
  if exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'messages'
      and policyname = 'messages_select_active_member'
      and qual ilike '%is_staff%'
  ) then
    raise exception 'messages_select_active_member must not expose arbitrary chats to is_staff()';
  end if;

  raise notice 'MinGo Step 8 & 9 RLS & concurrency invariants PASSED.';
end $$;
