-- =============================================================================
-- Stadium3D India — Phase 2 Migration 002: Row Level Security (RLS) & Realtime
-- =============================================================================

alter table public.profiles enable row level security;
alter table public.stadiums enable row level security;
alter table public.stands enable row level security;
alter table public.matches enable row level security;
alter table public.bookings enable row level security;
alter table public.booked_seats enable row level security;
alter table public.payments enable row level security;

-- 1. PROFILES
drop policy if exists "profiles_select_own_or_admin" on public.profiles;
create policy "profiles_select_own_or_admin" on public.profiles
  for select using (auth.uid() = id or public.is_admin());

drop policy if exists "profiles_update_own_no_role_escalation" on public.profiles;
create policy "profiles_update_own_no_role_escalation" on public.profiles
  for update
  using (auth.uid() = id)
  with check (
    auth.uid() = id
    and role = (select role from public.profiles where id = auth.uid())
  );

drop policy if exists "profiles_admin_update" on public.profiles;
create policy "profiles_admin_update" on public.profiles
  for update using (public.is_admin());

-- 2. STADIUMS (public read, admin write)
drop policy if exists "stadiums_public_read" on public.stadiums;
create policy "stadiums_public_read" on public.stadiums
  for select using (true);

drop policy if exists "stadiums_admin_write" on public.stadiums;
create policy "stadiums_admin_write" on public.stadiums
  for all using (public.is_admin()) with check (public.is_admin());

-- 3. STANDS (public read, admin write)
drop policy if exists "stands_public_read" on public.stands;
create policy "stands_public_read" on public.stands
  for select using (true);

drop policy if exists "stands_admin_write" on public.stands;
create policy "stands_admin_write" on public.stands
  for all using (public.is_admin()) with check (public.is_admin());

-- 4. MATCHES (public read, admin write)
drop policy if exists "matches_public_read" on public.matches;
create policy "matches_public_read" on public.matches
  for select using (true);

drop policy if exists "matches_admin_write" on public.matches;
create policy "matches_admin_write" on public.matches
  for all using (public.is_admin()) with check (public.is_admin());

-- 5. BOOKINGS (users read own; admin reads/updates all; writes via Edge Functions with service_role)
drop policy if exists "bookings_select_own_or_admin" on public.bookings;
create policy "bookings_select_own_or_admin" on public.bookings
  for select using (auth.uid() = user_id or public.is_admin());

drop policy if exists "bookings_admin_update" on public.bookings;
create policy "bookings_admin_update" on public.bookings
  for update using (public.is_admin()) with check (public.is_admin());

-- 6. BOOKED_SEATS
-- Public can see ONLY (match_id, seat_id) via column-level grants.
-- Writes are restricted to Edge Functions using the service role key.
revoke all on public.booked_seats from anon, authenticated;
grant select (match_id, seat_id) on public.booked_seats to anon, authenticated;

drop policy if exists "booked_seats_public_read" on public.booked_seats;
create policy "booked_seats_public_read" on public.booked_seats
  for select using (true);

-- 7. PAYMENTS (users read own via booking ownership; admin reads all; writes via Edge Functions only)
drop policy if exists "payments_select_own_or_admin" on public.payments;
create policy "payments_select_own_or_admin" on public.payments
  for select using (
    public.is_admin()
    or exists (
      select 1 from public.bookings b
      where b.id = payments.booking_id and b.user_id = auth.uid()
    )
  );

-- Enable Realtime updates for booked_seats so 3D bowls update live
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'booked_seats'
    ) then
      alter publication supabase_realtime add table public.booked_seats;
    end if;
  end if;
end $$;
