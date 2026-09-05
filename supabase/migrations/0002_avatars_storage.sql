-- Storage setup for profile pictures.
--
-- Run this once against your project: Supabase dashboard -> SQL Editor ->
-- New query -> paste this file -> Run. (Or `supabase db push` if you link
-- the CLI to the project.)
--
-- The app cannot do this itself: creating a bucket and writing storage
-- policies both require the service-role key, and the client only ever ships
-- the anon key -- see .env.example.
--
-- Uploads go to avatars/<user-id>/avatar — one object per user, overwritten
-- in place. The policies below key off that first path segment, so a signed-in
-- user can only ever touch their own file.

-- 1. The bucket. Public so <Image> can load an avatar by plain URL without
--    minting a signed URL on every render.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'avatars',
  'avatars',
  true,
  5242880, -- 5 MB, matches MAX_BYTES in src/features/profile/avatarUpload.ts
  array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- 2. Policies. storage.objects already has RLS enabled by default.
drop policy if exists "Avatar images are publicly readable" on storage.objects;
create policy "Avatar images are publicly readable"
  on storage.objects for select
  using (bucket_id = 'avatars');

drop policy if exists "Users can upload their own avatar" on storage.objects;
create policy "Users can upload their own avatar"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Needed as well as insert: the app uploads with upsert, which overwrites an
-- existing object rather than inserting a new one.
drop policy if exists "Users can update their own avatar" on storage.objects;
create policy "Users can update their own avatar"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users can delete their own avatar" on storage.objects;
create policy "Users can delete their own avatar"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
