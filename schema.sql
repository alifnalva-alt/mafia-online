-- Mafia Online starter schema. Run in Supabase SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  code text unique not null,
  host_id uuid not null,
  status text not null default 'lobby' check (status in ('lobby','night','day','voting','finished')),
  current_turn_user_id uuid,
  created_at timestamptz not null default now()
);

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nickname text not null check (char_length(nickname) between 1 and 24),
  avatar_url text,
  created_at timestamptz not null default now()
);

create table if not exists public.room_players (
  room_id uuid not null references public.rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  is_alive boolean not null default true,
  joined_at timestamptz not null default now(),
  primary key(room_id,user_id)
);

create table if not exists public.game_events (
  id bigint generated always as identity primary key,
  room_id uuid not null references public.rooms(id) on delete cascade,
  actor_id uuid,
  event_type text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.rooms enable row level security;
alter table public.profiles enable row level security;
alter table public.room_players enable row level security;
alter table public.game_events enable row level security;

-- Starter read policies. Production write policies and server-authoritative game actions
-- should be added before public launch; never expose service_role keys in the browser.
create policy "profiles readable by authenticated users" on public.profiles
for select to authenticated using (true);
create policy "users manage own profile" on public.profiles
for all to authenticated using (auth.uid() = id) with check (auth.uid() = id);
create policy "authenticated users can read rooms" on public.rooms
for select to authenticated using (true);
create policy "players can read room membership" on public.room_players
for select to authenticated using (true);
create policy "authenticated users can read game events" on public.game_events
for select to authenticated using (true);

alter publication supabase_realtime add table public.rooms;
alter publication supabase_realtime add table public.room_players;
alter publication supabase_realtime add table public.game_events;
