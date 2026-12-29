-- =============================================================================
-- Stadium3D India — Phase 2 Migration 001: Schema
-- Run this in Supabase SQL Editor (or via `supabase db push`).
-- =============================================================================

create extension if not exists pgcrypto;

-- 1. User profiles (mirrors auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  phone text not null default '',
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Automatically create a profile row whenever a new auth user signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, phone, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data->>'phone', ''),
    'user'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 2. Stadiums
create table if not exists public.stadiums (
  id text primary key,
  name text not null,
  short_name text not null,
  city text not null,
  capacity integer not null check (capacity > 0),
  established integer,
  description text not null default '',
  created_at timestamptz not null default now()
);

-- 3. Stands (authoritative seat pricing & layout per stadium)
create table if not exists public.stands (
  id text not null,
  stadium_id text not null references public.stadiums(id) on delete cascade,
  name text not null,
  tier text not null,
  price integer not null check (price > 0),
  color text not null default '#38bdf8',
  rows integer not null check (rows > 0),
  seats_per_row integer not null check (seats_per_row > 0),
  has_roof boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  primary key (stadium_id, id)
);

-- 4. Matches
create table if not exists public.matches (
  id text primary key,
  stadium_id text not null references public.stadiums(id) on delete cascade,
  title text not null,
  team_home text not null,
  team_away text not null,
  format text not null default 'T20',
  match_date timestamptz not null,
  status text not null default 'upcoming' check (status in ('upcoming', 'live', 'completed', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_matches_stadium_date on public.matches(stadium_id, match_date);
create index if not exists idx_matches_status_date on public.matches(status, match_date);

-- 5. Bookings
create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete restrict,
  match_id text not null references public.matches(id) on delete restrict,
  subtotal integer not null check (subtotal >= 0),
  fee integer not null check (fee >= 0),
  total integer not null check (total >= 0),
  status text not null default 'pending' check (status in ('pending', 'paid', 'cancelled', 'expired')),
  hold_expires_at timestamptz,
  razorpay_order_id text unique,
  invoice_number text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_bookings_user on public.bookings(user_id, created_at desc);
create index if not exists idx_bookings_pending_expiry on public.bookings(status, hold_expires_at);

-- 6. Booked Seats (PRIMARY KEY prevents double-booking at DB level!)
create table if not exists public.booked_seats (
  booking_id uuid not null references public.bookings(id) on delete cascade,
  match_id text not null references public.matches(id) on delete cascade,
  seat_id text not null,
  stand_id text,
  row_num integer,
  seat_num integer,
  price integer not null check (price >= 0),
  created_at timestamptz not null default now(),
  primary key (match_id, seat_id)
);

create index if not exists idx_booked_seats_booking on public.booked_seats(booking_id);

-- 7. Payments
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings(id) on delete cascade,
  razorpay_order_id text,
  razorpay_payment_id text not null unique,
  amount integer not null check (amount >= 0),
  currency text not null default 'INR',
  status text not null default 'captured',
  raw_payload jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_payments_booking on public.payments(booking_id);

-- Helper: check if current authenticated user is an admin without RLS recursion
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

-- Updated_at maintenance trigger
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated on public.profiles;
create trigger trg_profiles_updated before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_matches_updated on public.matches;
create trigger trg_matches_updated before update on public.matches
  for each row execute function public.set_updated_at();

drop trigger if exists trg_bookings_updated on public.bookings;
create trigger trg_bookings_updated before update on public.bookings
  for each row execute function public.set_updated_at();
