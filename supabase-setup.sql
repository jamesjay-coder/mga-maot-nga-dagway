-- RUN THIS IN SUPABASE SQL EDITOR AFTER CREATING THE TWO AUTH USERS.
-- Replace the two UUID placeholders below with the users' IDs from Authentication > Users.

-- Private allowlist: only these two Supabase Auth accounts can use the app.
create table if not exists public.app_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text unique not null
);

alter table public.app_members enable row level security;

drop policy if exists "Members can see the member list" on public.app_members;
create policy "Members can see the member list"
on public.app_members for select
to authenticated
using (user_id = auth.uid());

-- Memory metadata.
create table if not exists public.memories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  file_path text not null unique,
  file_name text not null,
  media_type text not null check (media_type in ('image','video')),
  caption text not null default '',
  memory_date date not null default current_date,
  created_at timestamptz not null default now()
);

alter table public.memories enable row level security;

drop policy if exists "Approved users can view memories" on public.memories;
create policy "Approved users can view memories"
on public.memories for select to authenticated
using (exists (select 1 from public.app_members m where m.user_id = auth.uid()));

drop policy if exists "Approved users can add memories" on public.memories;
create policy "Approved users can add memories"
on public.memories for insert to authenticated
with check (
  user_id = auth.uid()
  and exists (select 1 from public.app_members m where m.user_id = auth.uid())
);

drop policy if exists "Approved users can delete memories" on public.memories;
create policy "Approved users can delete memories"
on public.memories for delete to authenticated
using (exists (select 1 from public.app_members m where m.user_id = auth.uid()));

-- Create a PRIVATE storage bucket. File size limit is 50 MB.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'couple-memories',
  'couple-memories',
  false,
  52428800,
  array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/quicktime','video/webm']
)
on conflict (id) do update
set public = false,
    file_size_limit = 52428800,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Approved users can view memory files" on storage.objects;
create policy "Approved users can view memory files"
on storage.objects for select to authenticated
using (
  bucket_id = 'couple-memories'
  and exists (select 1 from public.app_members m where m.user_id = auth.uid())
);

drop policy if exists "Approved users can upload memory files" on storage.objects;
create policy "Approved users can upload memory files"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'couple-memories'
  and exists (select 1 from public.app_members m where m.user_id = auth.uid())
);

drop policy if exists "Approved users can delete memory files" on storage.objects;
create policy "Approved users can delete memory files"
on storage.objects for delete to authenticated
using (
  bucket_id = 'couple-memories'
  and exists (select 1 from public.app_members m where m.user_id = auth.uid())
);

-- AFTER creating the two users in Authentication > Users,
-- copy their UUIDs and run this INSERT (replace both placeholders):
-- insert into public.app_members (user_id, email) values
-- ('FIRST-USER-UUID-HERE', 'your-email@example.com'),
-- ('SECOND-USER-UUID-HERE', 'girlfriend-email@example.com');
