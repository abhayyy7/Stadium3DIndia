import { handlePreflight, jsonResponse } from '../_shared/cors.ts';
import { hmacSha256Hex, timingSafeEqual } from '../_shared/crypto.ts';
import { getAdminClient, getAuthenticatedUser } from '../_shared/supabase.ts';

Deno.serve(async (req: Request) => {
  const preflight = handlePreflight(req);
  if (preflight) return preflight;

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  try {
    const user = await getAuthenticatedUser(req);
    if (!user) {
      return jsonResponse({ error: 'Unauthorized.' }, 401);
    }

    const body = await req.json().catch(() => null);
    const bookingId = typeof body?.booking_id === 'string' ? body.booking_id.trim() : '';
    const orderId = typeof body?.razorpay_order_id === 'string' ? body.razorpay_order_id.trim() : '';
    const paymentId = typeof body?.razorpay_payment_id === 'string' ? body.razorpay_payment_id.trim() : '';
    const signature = typeof body?.razorpay_signature === 'string' ? body.razorpay_signature.trim() : '';

    if (!bookingId || !orderId || !paymentId || !signature) {
      return jsonResponse({ error: 'Missing required payment verification fields.' }, 400);
    }

    const rzpSecret = Deno.env.get('RAZORPAY_KEY_SECRET');
    if (!rzpSecret) {
      return jsonResponse({ error: 'Payment secret is not configured.' }, 500);
    }

    // 1. Verify HMAC-SHA256 signature using constant-time comparison
    const expectedSig = await hmacSha256Hex(rzpSecret, `${orderId}|${paymentId}`);
    if (!timingSafeEqual(expectedSig, signature)) {
      return jsonResponse({ error: 'Invalid payment signature. Verification failed.' }, 400);
    }

    const admin = getAdminClient();

    // 2. Verify booking belongs to the authenticated user & order matches
    const { data: booking, error: fetchErr } = await admin
      .from('bookings')
      .select('id, user_id, total, status, razorpay_order_id')
      .eq('id', bookingId)
      .maybeSingle();

    if (fetchErr || !booking) {
      return jsonResponse({ error: 'Booking not found.' }, 404);
    }
    if (booking.user_id !== user.id) {
      return jsonResponse({ error: 'Forbidden.' }, 403);
    }
    if (booking.razorpay_order_id && booking.razorpay_order_id !== orderId) {
      return jsonResponse({ error: 'Order ID mismatch for this booking.' }, 400);
    }

    // 3. Idempotent DB confirmation
    const { data: confirmResult, error: confirmErr } = await admin.rpc('confirm_booking_payment', {
      p_booking_id: booking.id,
      p_razorpay_order_id: orderId,
      p_razorpay_payment_id: paymentId,
      p_amount: booking.total,
      p_currency: 'INR',
      p_raw_payload: { source: 'verify-payment', razorpay_order_id: orderId, razorpay_payment_id: paymentId }
    });

    if (confirmErr) {
      console.error('confirm_booking_payment error:', confirmErr);
      return jsonResponse({ error: 'Could not finalize booking.' }, 500);
    }

    // 4. Trigger Brevo invoice email (non-blocking — payment is already confirmed)
    if (!confirmResult?.already_paid) {
      const fnUrl = `${Deno.env.get('SUPABASE_URL')}/functions/v1/send-invoice-email`;
      const secretKey = Deno.env.get('SUPABASE_SECRET_KEY') || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
      fetch(fnUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${secretKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ booking_id: booking.id })
      }).catch((err) => console.warn('send-invoice-email non-blocking error:', err));
    }

    return jsonResponse({
      success: true,
      booking_id: booking.id,
      invoice_number: confirmResult?.invoice_number,
      already_paid: Boolean(confirmResult?.already_paid)
    });
  } catch (err) {
    console.error('verify-payment error:', err);
    return jsonResponse({ error: err instanceof Error ? err.message : 'Unexpected server error' }, 500);
  }
});
