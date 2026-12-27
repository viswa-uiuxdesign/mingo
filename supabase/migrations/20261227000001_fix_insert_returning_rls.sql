-- Fix INSERT ... RETURNING RLS failure on public.plans (and prevent the same on public.chat_groups).
--
-- Root cause:
--   plans_select_visible called can_view_plan(id), which re-queries public.plans.
--   During INSERT ... RETURNING (used by PostgREST / supabase-js .insert().select('id')),
--   the newly inserted row is not yet visible to a separate SELECT inside can_view_plan(id),
--   so Postgres raises: 42501 "new row violates row-level security policy for table \"plans\"".
--
-- Fix:
--   Short-circuit with host_id = auth.uid() (and created_by = auth.uid() on chat_groups)
--   directly against the row tuple before calling helper functions.

drop policy if exists plans_select_visible on public.plans;
create policy plans_select_visible
  on public.plans
  for select
  to authenticated
  using (
    host_id = auth.uid()
    or public.can_view_plan(id)
    or public.is_staff()
  );

drop policy if exists chat_groups_select_member on public.chat_groups;
create policy chat_groups_select_member
  on public.chat_groups
  for select
  to authenticated
  using (
    created_by = auth.uid()
    or public.is_active_group_member(id)
    or public.is_staff()
  );
