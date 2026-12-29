import { handlePreflight, jsonResponse } from '../_shared/cors.ts';
import { getAdminClient } from '../_shared/supabase.ts';

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatInr(amount: number): string {
  return '₹' + Math.round(Number(amount || 0)).toLocaleString('en-IN');
}

Deno.serve(async (req: Request) => {
  const preflight = handlePreflight(req);
  if (preflight) return preflight;

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  try {
    // Only allow internal service_role calls
    const authHeader = req.headers.get('Authorization') || '';
    const secretKey = Deno.env.get('SUPABASE_SECRET_KEY') || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
    if (!secretKey || authHeader !== `Bearer ${secretKey}`) {
      return jsonResponse({ error: 'Forbidden' }, 403);
    }

    const brevoApiKey = Deno.env.get('BREVO_API_KEY');
    const senderEmail = Deno.env.get('BREVO_SENDER_EMAIL');
    const senderName = Deno.env.get('BREVO_SENDER_NAME') || 'Stadium3D India';

    if (!brevoApiKey || !senderEmail) {
      return jsonResponse({ error: 'Brevo environment variables not configured.' }, 500);
    }

    const body = await req.json().catch(() => null);
    const bookingId = typeof body?.booking_id === 'string' ? body.booking_id.trim() : '';
    if (!bookingId) {
      return jsonResponse({ error: 'booking_id is required.' }, 400);
    }

    const admin = getAdminClient();

    const { data: booking, error: bErr } = await admin
      .from('bookings')
      .select(`
        id, user_id, match_id, subtotal, fee, total, status, invoice_number, created_at,
        matches(title, match_date, format, stadiums(name, city)),
        booked_seats(seat_id, stand_id, row_num, seat_num, price),
        payments(razorpay_payment_id, created_at, status)
      `)
      .eq('id', bookingId)
      .maybeSingle();

    if (bErr || !booking) {
      return jsonResponse({ error: 'Booking not found.' }, 404);
    }

    const { data: authUser } = await admin.auth.admin.getUserById(booking.user_id);
    const recipientEmail = authUser?.user?.email;
    const recipientName = authUser?.user?.user_metadata?.full_name || recipientEmail?.split('@')[0] || 'Cricket Fan';

    if (!recipientEmail) {
      return jsonResponse({ error: 'Recipient email not found.' }, 404);
    }

    const matchInfo = (booking as Record<string, unknown>).matches as Record<string, unknown> | null;
    const stadiumInfo = matchInfo?.stadiums as Record<string, unknown> | null;
    const seats = ((booking as Record<string, unknown>).booked_seats as Array<Record<string, unknown>>) || [];
    const payments = ((booking as Record<string, unknown>).payments as Array<Record<string, unknown>>) || [];
    const paymentId = payments[0]?.razorpay_payment_id || 'N/A';

    const matchDateStr = matchInfo?.match_date
      ? new Date(String(matchInfo.match_date)).toLocaleString('en-IN', {
          dateStyle: 'medium',
          timeStyle: 'short',
          timeZone: 'Asia/Kolkata'
        }) + ' IST'
      : 'TBD';

    const seatRowsHtml = seats
      .map(
        (s) => `
        <tr>
          <td style="padding:8px 10px;border-bottom:1px solid #1e293b;color:#f8fafc">${escapeHtml(s.stand_id)}</td>
          <td style="padding:8px 10px;border-bottom:1px solid #1e293b;color:#cbd5e1">Row ${escapeHtml(s.row_num)} · Seat ${escapeHtml(s.seat_num)}</td>
          <td style="padding:8px 10px;border-bottom:1px solid #1e293b;color:#f59e0b;text-align:right;font-weight:600">${escapeHtml(formatInr(Number(s.price)))}</td>
        </tr>`
      )
      .join('');

    const htmlContent = `
      <div style="font-family:Inter,Arial,sans-serif;background:#070b14;color:#f8fafc;padding:28px;border-radius:12px;max-width:640px;margin:0 auto">
        <h1 style="margin:0 0 4px;color:#f59e0b;font-size:26px">Stadium3D India</h1>
        <p style="margin:0 0 20px;color:#94a3b8;font-size:13px">Official Booking Invoice &amp; Confirmation</p>

        <div style="background:#0f172a;border:1px solid #1e293b;border-radius:10px;padding:16px;margin-bottom:18px">
          <div style="font-size:13px;color:#94a3b8">Invoice Number</div>
          <div style="font-size:18px;font-weight:700;color:#38bdf8">${escapeHtml(booking.invoice_number || booking.id)}</div>
          <div style="margin-top:8px;font-size:13px;color:#cbd5e1">
            <strong>Booking ID:</strong> ${escapeHtml(booking.id)}<br/>
            <strong>Payment ID:</strong> ${escapeHtml(paymentId)}<br/>
            <strong>Date:</strong> ${escapeHtml(new Date().toLocaleDateString('en-IN'))}
          </div>
        </div>

        <div style="background:#0f172a;border:1px solid #1e293b;border-radius:10px;padding:16px;margin-bottom:18px">
          <div style="font-size:16px;font-weight:700;color:#f8fafc">${escapeHtml(matchInfo?.title || 'Cricket Match')}</div>
          <div style="font-size:13px;color:#cbd5e1;margin-top:4px">
            ${escapeHtml(stadiumInfo?.name || '')} · ${escapeHtml(stadiumInfo?.city || '')}<br/>
            ${escapeHtml(matchDateStr)}
          </div>
        </div>

        <table style="width:100%;border-collapse:collapse;font-size:13px;background:#0f172a;border-radius:10px;overflow:hidden;margin-bottom:18px">
          <thead>
            <tr style="background:#1e293b">
              <th style="padding:9px 10px;text-align:left;color:#94a3b8">Stand</th>
              <th style="padding:9px 10px;text-align:left;color:#94a3b8">Row / Seat</th>
              <th style="padding:9px 10px;text-align:right;color:#94a3b8">Price</th>
            </tr>
          </thead>
          <tbody>${seatRowsHtml}</tbody>
        </table>

        <div style="font-size:14px;padding:10px 4px;border-top:1px solid #1e293b">
          <div style="display:flex;justify-content:space-between;margin-bottom:4px"><span>Subtotal:</span> <strong>${escapeHtml(formatInr(booking.subtotal))}</strong></div>
          <div style="display:flex;justify-content:space-between;margin-bottom:6px;color:#94a3b8"><span>Convenience Fee (5%):</span> <span>${escapeHtml(formatInr(booking.fee))}</span></div>
          <div style="display:flex;justify-content:space-between;font-size:18px;color:#f59e0b;font-weight:700"><span>Total Paid:</span> <span>${escapeHtml(formatInr(booking.total))}</span></div>
        </div>

        <p style="margin:20px 0 0;font-size:12px;color:#94a3b8">
          Log in to <strong>My Bookings</strong> on Stadium3D India anytime to download your PDF Invoice and QR E-Ticket.
        </p>
      </div>
    `;

    // Brevo Transactional Email HTTP API (no SMTP!)
    const brevoResp = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': brevoApiKey,
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify({
        sender: { name: senderName, email: senderEmail },
        to: [{ email: recipientEmail, name: recipientName }],
        subject: `Stadium3D India Invoice ${booking.invoice_number || ''} — Booking Confirmed`,
        htmlContent
      })
    });

    if (!brevoResp.ok) {
      const errText = await brevoResp.text();
      console.error('Brevo API error:', errText);
      return jsonResponse({ error: 'Brevo email send failed', details: errText }, 502);
    }

    const brevoData = await brevoResp.json();
    return jsonResponse({ sent: true, messageId: brevoData.messageId });
  } catch (err) {
    console.error('send-invoice-email error:', err);
    return jsonResponse({ error: err instanceof Error ? err.message : 'Unexpected error' }, 500);
  }
});
