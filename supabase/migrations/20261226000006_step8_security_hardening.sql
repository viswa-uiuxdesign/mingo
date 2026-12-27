-- Step 8: Security hardening — Storage bucket size & MIME type limits
-- Safe to run repeatedly on Supabase PostgreSQL.

update storage.buckets
set
  file_size_limit = 5242880, -- 5 MB
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/heic']
where id in ('avatars', 'plan-covers');

update storage.buckets
set
  file_size_limit = 10485760, -- 10 MB
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/heic']
where id in ('post-media', 'chat-media');

-- Restrict public bucket writes / private bucket reads reminder:
-- All 4 buckets are governed by storage.objects policies created in 20261225000002_rls_and_rpcs.sql.
-- Ensure anonymous callers cannot execute authenticated-only mutation RPCs if granted by default.
revoke execute on function public.add_trip_itinerary_item(uuid, integer, text, text, text, text) from anon;
revoke execute on function public.delete_trip_itinerary_item(uuid) from anon;
revoke execute on function public.record_recent_search(text) from anon;
revoke execute on function public.clear_recent_searches() from anon;

-- Re-assert authenticated grants explicitly.
grant execute on function public.add_trip_itinerary_item(uuid, integer, text, text, text, text) to authenticated;
grant execute on function public.delete_trip_itinerary_item(uuid) to authenticated;
grant execute on function public.record_recent_search(text) to authenticated;
grant execute on function public.clear_recent_searches() to authenticated;
