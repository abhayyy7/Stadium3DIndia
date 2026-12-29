-- =============================================================================
-- Stadium3D India — Phase 5 Migration 005: Hold-Expiry Cron Job (pg_cron)
-- Expires pending bookings older than 10 minutes and frees their booked_seats.
-- =============================================================================

create or replace function public.expire_pending_bookings()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_expired_count integer := 0;
begin
  with expired as (
    update public.bookings
    set status = 'expired',
        updated_at = now()
    where status = 'pending'
      and hold_expires_at is not null
      and hold_expires_at < now()
    returning id
  ),
  freed as (
    delete from public.booked_seats bs
    using expired e
    where bs.booking_id = e.id
  )
  select count(*) into v_expired_count from expired;

  return v_expired_count;
end;
$$;

revoke all on function public.expire_pending_bookings() from public, anon, authenticated;
grant execute on function public.expire_pending_bookings() to service_role;

-- Enable pg_cron and schedule every minute (if extension is available in Supabase)
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;

    -- Unschedule previous job with same name if re-running migration
    perform cron.unschedule(jobid)
    from cron.job
    where jobname = 'expire-stadium-holds';

    perform cron.schedule(
      'expire-stadium-holds',
      '* * * * *',
      'select public.expire_pending_bookings();'
    );
  end if;
end $$;
