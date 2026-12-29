import { jsonResponse } from '../_shared/cors.ts';
import { hmacSha256Hex, timingSafeEqual } from '../_shared/crypto.ts';
import { getAdminClient } from '../_shared/supabase.ts';

/**
 * Razorpay Webhook (idempotent backup confirmation if browser closes after payment).
 * Configure webhook URL in Razorpay Dashboard -> Test Mode -> Webhooks:
 *   https://<PROJECT_REF>.supabase.co/functions/v1/razorpay-webhook
 * Events: payment.captured, order.paid
 */
Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  try {
    const webhookSecret = Deno.env.get('RAZORPAY_WEBHOOK_SECRET');
    if (!webhookSecret) {
      return jsonResponse({ error: 'Webhook secret not configured.' }, 500);
    }

    const rawBody = await req.text();
    const signature = req.headers.get('x-razorpay-signature') || '';
    const expectedSig = await hmacSha256Hex(webhookSecret, rawBody);

    if (!signature || !timingSafeEqual(expectedSig, signature)) {
      return jsonResponse({ error: 'Invalid webhook signature.' }, 400);
    }

    const event = JSON.parse(rawBody);
    const eventType = event?.event;
    if (eventType !== 'payment.captured' && eventType !== 'order.paid') {
      return jsonResponse({ received: true, ignored: eventType });
    }

    const paymentEntity = event?.payload?.payment?.entity;
    const orderEntity = event?.payload?.order?.entity;
    const orderId = paymentEntity?.order_id || orderEntity?.id;
    const paymentId = paymentEntity?.id || `order_paid_${orderId}`;
    const bookingIdFromNotes = paymentEntity?.notes?.booking_id || orderEntity?.notes?.booking_id;
    const amountInr = Math.round(Number(paymentEntity?.amount || orderEntity?.amount || 0) / 100);

    if (!orderId) {
      return jsonResponse({ received: true, ignored: 'missing_order_id' });
    }

    const admin = getAdminClient();

    // Locate booking by razorpay_order_id or note booking_id
    let bookingId = bookingIdFromNotes;
    if (!bookingId) {
      const { data: b } = await admin
        .from('bookings')
        .select('id, total')
        .eq('razorpay_order_id', orderId)
        .maybeSingle();
      bookingId = b?.id;
    }

    if (!bookingId) {
      return jsonResponse({ received: true, ignored: 'booking_not_found' });
    }

    const { data: result, error: rpcErr } = await admin.rpc('confirm_booking_payment', {
      p_booking_id: bookingId,
      p_razorpay_order_id: orderId,
      p_razorpay_payment_id: paymentId,
      p_amount: amountInr,
      p_currency: paymentEntity?.currency || 'INR',
      p_raw_payload: { source: 'razorpay-webhook', event: eventType }
    });

    if (rpcErr) {
      console.error('Webhook confirm_booking_payment error:', rpcErr);
      return jsonResponse({ error: 'Database update failed' }, 500);
    }

    if (!result?.already_paid) {
      const fnUrl = `${Deno.env.get('SUPABASE_URL')}/functions/v1/send-invoice-email`;
      const secretKey = Deno.env.get('SUPABASE_SECRET_KEY') || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
      fetch(fnUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${secretKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ booking_id: bookingId })
      }).catch((err) => console.warn('webhook email non-blocking error:', err));
    }

    return jsonResponse({ received: true, booking_id: bookingId, already_paid: Boolean(result?.already_paid) });
  } catch (err) {
    console.error('razorpay-webhook error:', err);
    return jsonResponse({ error: 'Webhook error' }, 500);
  }
});
