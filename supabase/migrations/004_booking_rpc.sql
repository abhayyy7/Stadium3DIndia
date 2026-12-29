-- =============================================================================
-- Stadium3D India — Phase 3 Migration 004: Atomic Seat Hold & Payment RPCs
-- =============================================================================

-- Atomically validates seats, recomputes authoritative price from public.stands,
-- inserts booking + booked_seats in a single transaction.
-- Any double-booking raises SQLSTATE 23505 (unique_violation).
create or replace function public.create_booking_hold(
  p_user_id uuid,
  p_match_id text,
  p_seat_ids text[],
  p_hold_minutes integer default 10
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_match record;
  v_seat_id text;
  v_stand_id text;
  v_row_num integer;
  v_seat_num integer;
  v_stand record;
  v_clean_ids text[];
  v_subtotal integer := 0;
  v_fee integer := 0;
  v_total integer := 0;
  v_booking_id uuid;
  v_expires_at timestamptz := now() + make_interval(mins => greatest(1, least(p_hold_minutes, 15)));
  v_seats_json jsonb := '[]'::jsonb;
  v_parsed_rows jsonb := '[]'::jsonb;
  v_item jsonb;
  v_re text[];
begin
  -- Deduplicate & validate count (1..10)
  select array_agg(distinct s) into v_clean_ids
  from unnest(coalesce(p_seat_ids, array[]::text[])) as s
  where length(trim(s)) > 0;

  if v_clean_ids is null or array_length(v_clean_ids, 1) < 1 then
    raise exception 'NO_SEATS: Please select at least 1 seat.';
  end if;

  if array_length(v_clean_ids, 1) > 10 then
    raise exception 'TOO_MANY_SEATS: Maximum 10 seats allowed per booking.';
  end if;

  -- Verify match exists & is open for booking
  select id, stadium_id, status into v_match
  from public.matches
  where id = p_match_id;

  if not found then
    raise exception 'MATCH_NOT_FOUND: Match does not exist.';
  end if;

  if v_match.status not in ('upcoming', 'live') then
    raise exception 'MATCH_CLOSED: This match is no longer open for booking.';
  end if;

  -- Parse each seat_id (<stand_id>-R<row>-S<seat>) and compute authoritative price
  foreach v_seat_id in array v_clean_ids loop
    v_re := regexp_match(v_seat_id, '^([a-z0-9-]+)-R([0-9]+)-S([0-9]+)$');
    if v_re is null then
      raise exception 'INVALID_SEAT: Invalid seat ID format (%).', v_seat_id;
    end if;

    v_stand_id := v_re[1];
    v_row_num := v_re[2]::integer;
    v_seat_num := v_re[3]::integer;

    select id, name, tier, price, rows, seats_per_row into v_stand
    from public.stands
    where stadium_id = v_match.stadium_id and id = v_stand_id;

    if not found then
      raise exception 'INVALID_STAND: Stand (%) not found for this stadium.', v_stand_id;
    end if;

    if v_row_num < 1 or v_row_num > v_stand.rows or v_seat_num < 1 or v_seat_num > v_stand.seats_per_row then
      raise exception 'INVALID_SEAT_BOUNDS: Seat (%) is out of range.', v_seat_id;
    end if;

    v_subtotal := v_subtotal + v_stand.price;

    v_parsed_rows := v_parsed_rows || jsonb_build_object(
      'seat_id', v_seat_id,
      'stand_id', v_stand.id,
      'stand_name', v_stand.name,
      'tier', v_stand.tier,
      'row_num', v_row_num,
      'seat_num', v_seat_num,
      'price', v_stand.price
    );
  end loop;

  v_fee := round(v_subtotal * 0.05)::integer;
  v_total := v_subtotal + v_fee;

  -- Insert pending booking
  insert into public.bookings (user_id, match_id, subtotal, fee, total, status, hold_expires_at)
  values (p_user_id, p_match_id, v_subtotal, v_fee, v_total, 'pending', v_expires_at)
  returning id into v_booking_id;

  -- Insert all seats atomically; unique_violation rolls back entire booking!
  for v_item in select * from jsonb_array_elements(v_parsed_rows) loop
    insert into public.booked_seats (booking_id, match_id, seat_id, stand_id, row_num, seat_num, price)
    values (
      v_booking_id,
      p_match_id,
      v_item->>'seat_id',
      v_item->>'stand_id',
      (v_item->>'row_num')::integer,
      (v_item->>'seat_num')::integer,
      (v_item->>'price')::integer
    );
    v_seats_json := v_seats_json || v_item;
  end loop;

  return jsonb_build_object(
    'booking_id', v_booking_id,
    'match_id', p_match_id,
    'subtotal', v_subtotal,
    'fee', v_fee,
    'total', v_total,
    'hold_expires_at', v_expires_at,
    'seats', v_seats_json
  );
exception
  when unique_violation then
    raise exception 'SEAT_TAKEN: One or more selected seats were just taken by another fan. Please choose different seats.'
      using errcode = '23505';
end;
$$;

-- Idempotent payment confirmation used by both verify-payment and razorpay-webhook
create or replace function public.confirm_booking_payment(
  p_booking_id uuid,
  p_razorpay_order_id text,
  p_razorpay_payment_id text,
  p_amount integer,
  p_currency text default 'INR',
  p_raw_payload jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_booking record;
  v_invoice_no text;
  v_already_paid boolean := false;
begin
  select * into v_booking
  from public.bookings
  where id = p_booking_id
  for update;

  if not found then
    raise exception 'BOOKING_NOT_FOUND: Booking does not exist.';
  end if;

  if v_booking.status = 'paid' then
    v_already_paid := true;
    v_invoice_no := v_booking.invoice_number;
  else
    v_invoice_no := 'S3D-' || to_char(now(), 'YYYYMMDD') || '-' || upper(substring(p_booking_id::text, 1, 6));

    update public.bookings
    set
      status = 'paid',
      razorpay_order_id = coalesce(razorpay_order_id, p_razorpay_order_id),
      invoice_number = coalesce(invoice_number, v_invoice_no),
      hold_expires_at = null
    where id = p_booking_id;
  end if;

  -- Idempotent payment insert
  insert into public.payments (booking_id, razorpay_order_id, razorpay_payment_id, amount, currency, status, raw_payload)
  values (p_booking_id, p_razorpay_order_id, p_razorpay_payment_id, p_amount, p_currency, 'captured', p_raw_payload)
  on conflict (razorpay_payment_id) do nothing;

  return jsonb_build_object(
    'booking_id', p_booking_id,
    'invoice_number', v_invoice_no,
    'already_paid', v_already_paid,
    'status', 'paid'
  );
end;
$$;

-- Lock down RPC execution strictly to service_role (Edge Functions)
revoke all on function public.create_booking_hold(uuid, text, text[], integer) from public, anon, authenticated;
revoke all on function public.confirm_booking_payment(uuid, text, text, integer, text, jsonb) from public, anon, authenticated;
grant execute on function public.create_booking_hold(uuid, text, text[], integer) to service_role;
grant execute on function public.confirm_booking_payment(uuid, text, text, integer, text, jsonb) to service_role;
