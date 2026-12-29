import { handlePreflight, jsonResponse } from '../_shared/cors.ts';
import { getAdminClient, getAuthenticatedUser } from '../_shared/supabase.ts';

Deno.serve(async (req: Request) => {
  const preflight = handlePreflight(req);
  if (preflight) return preflight;

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  try {
    // 1. Verify JWT and confirmed email
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return jsonResponse({ error: 'Unauthorized. Please log in to book tickets.' }, 401);
    }
    if (!user.email_confirmed_at) {
      return jsonResponse({ error: 'Please verify your email address before booking tickets.' }, 403);
    }

    // 2. Parse & validate input
    const body = await req.json().catch(() => null);
    const matchId = typeof body?.match_id === 'string' ? body.match_id.trim() : '';
    const seatIds = Array.isArray(body?.seat_ids)
      ? body.seat_ids.filter((s: unknown): s is string => typeof s === 'string').map((s: string) => s.trim())
      : [];

    if (!matchId) {
      return jsonResponse({ error: 'match_id is required.' }, 400);
    }
    if (seatIds.length < 1 || seatIds.length > 10) {
      return jsonResponse({ error: 'Select between 1 and 10 seats per booking.' }, 400);
    }

    const admin = getAdminClient();

    // 3. Atomic seat hold + server-authoritative price computation
    const { data: hold, error: holdError } = await admin.rpc('create_booking_hold', {
      p_user_id: user.id,
      p_match_id: matchId,
      p_seat_ids: seatIds,
      p_hold_minutes: 10
    });

    if (holdError) {
      const msg = holdError.message || 'Could not reserve seats.';
      if (holdError.code === '23505' || msg.includes('SEAT_TAKEN')) {
        return jsonResponse({ error: 'One or more selected seats are already taken. Please pick other seats.' }, 409);
      }
      return jsonResponse({ error: msg }, 400);
    }

    // 4. Create Razorpay TEST Order
    const rzpKeyId = Deno.env.get('RAZORPAY_KEY_ID');
    const rzpSecret = Deno.env.get('RAZORPAY_KEY_SECRET');
    if (!rzpKeyId || !rzpSecret) {
      // Release hold cleanly so seats aren't stuck
      await admin.from('bookings').update({ status: 'cancelled' }).eq('id', hold.booking_id);
      await admin.from('booked_seats').delete().eq('booking_id', hold.booking_id);
      return jsonResponse({ error: 'Payment gateway is not configured on the server.' }, 500);
    }

    const amountPaise = Number(hold.total) * 100;
    const authToken = btoa(`${rzpKeyId}:${rzpSecret}`);

    const rzpResp = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${authToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency: 'INR',
        receipt: String(hold.booking_id),
        notes: {
          booking_id: String(hold.booking_id),
          match_id: matchId,
          user_id: user.id
        }
      })
    });

    if (!rzpResp.ok) {
      const errBody = await rzpResp.text();
      console.error('Razorpay order error:', errBody);
      await admin.from('bookings').update({ status: 'cancelled' }).eq('id', hold.booking_id);
      await admin.from('booked_seats').delete().eq('booking_id', hold.booking_id);
      return jsonResponse({ error: 'Failed to initialize payment order. Please try again.' }, 502);
    }

    const order = await rzpResp.json();

    // 5. Persist razorpay_order_id on the booking
    const { error: updErr } = await admin
      .from('bookings')
      .update({ razorpay_order_id: order.id })
      .eq('id', hold.booking_id);

    if (updErr) {
      console.error('Failed to store razorpay_order_id:', updErr);
    }

    return jsonResponse({
      booking_id: hold.booking_id,
      match_id: hold.match_id,
      razorpay_order_id: order.id,
      razorpay_key_id: rzpKeyId,
      amount: amountPaise,
      currency: 'INR',
      subtotal: hold.subtotal,
      fee: hold.fee,
      total: hold.total,
      hold_expires_at: hold.hold_expires_at,
      seats: hold.seats
    });
  } catch (err) {
    console.error('create-order error:', err);
    return jsonResponse({ error: err instanceof Error ? err.message : 'Unexpected server error' }, 500);
  }
});
