-- Run once in the Supabase SQL editor for the intended project.
create table if not exists public.reelpick_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  snapshot jsonb not null check (jsonb_typeof(snapshot) = 'object' and octet_length(snapshot::text) <= 2000000),
  updated_at timestamptz not null default now()
);
alter table public.reelpick_profiles enable row level security;
revoke all on public.reelpick_profiles from public, anon, authenticated;
grant select, insert, update, delete on public.reelpick_profiles to authenticated;
drop policy if exists own_reelpick_profile on public.reelpick_profiles;
create policy own_reelpick_profile on public.reelpick_profiles for all to authenticated
using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

