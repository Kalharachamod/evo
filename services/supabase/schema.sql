-- EVO database (Supabase / PostgreSQL)
-- Run once: Supabase dashboard → SQL Editor → New query → paste this file → Run.
--
-- Farmers sign in with their phone number + a 6-digit PIN. Supabase Auth stores the login
-- (the PIN is hashed by Supabase); these tables hold the farmer's profile and farm data.
-- Row Level Security makes sure each farmer can only read and change their own rows.

-- ---------------------------------------------------------------- profiles
create table if not exists public.profiles (
  id            uuid primary key references auth.users (id) on delete cascade,
  name          text not null check (char_length(name) between 2 and 80),
  phone         text not null unique,            -- international format without "+", e.g. 94771234567
  country       text not null,
  district      text not null,
  crops         text[] not null default '{}',
  organic_only  boolean not null default false,
  lang          text not null default 'en' check (lang in ('en', 'si', 'ta')),
  lat           double precision,
  lng           double precision,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists "own profile: read" on public.profiles;
create policy "own profile: read" on public.profiles
  for select using (auth.uid() = id);

drop policy if exists "own profile: create" on public.profiles;
create policy "own profile: create" on public.profiles
  for insert with check (auth.uid() = id);

drop policy if exists "own profile: update" on public.profiles;
create policy "own profile: update" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

-- ---------------------------------------------------------------- farm data
-- The farmer's fields, scans, pest scans, tasks, expenses, harvests and chat, kept as one JSON document
-- so the app can sync it in one step (offline first). Split into separate tables later if officers need reports.
create table if not exists public.farm_data (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  data        jsonb not null default '{}'::jsonb,
  updated_at  timestamptz not null default now()
);

alter table public.farm_data enable row level security;

drop policy if exists "own farm: read" on public.farm_data;
create policy "own farm: read" on public.farm_data
  for select using (auth.uid() = user_id);

drop policy if exists "own farm: create" on public.farm_data;
create policy "own farm: create" on public.farm_data
  for insert with check (auth.uid() = user_id);

drop policy if exists "own farm: update" on public.farm_data;
create policy "own farm: update" on public.farm_data
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- keep updated_at current
create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists profiles_touch on public.profiles;
create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

drop trigger if exists farm_data_touch on public.farm_data;
create trigger farm_data_touch before update on public.farm_data
  for each row execute function public.touch_updated_at();
