import { handlePreflight, jsonResponse } from '../_shared/cors.ts';
import { getAuthenticatedUser } from '../_shared/supabase.ts';

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Send welcome email via Brevo HTTP API after user registration.
 */
Deno.serve(async (req: Request) => {
  const preflight = handlePreflight(req);
  if (preflight) return preflight;

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  try {
    const user = await getAuthenticatedUser(req);
    const body = await req.json().catch(() => null);

    // Allow either authenticated user or service_role webhook
    const authHeader = req.headers.get('Authorization') || '';
    const secretKey = Deno.env.get('SUPABASE_SECRET_KEY') || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
    const isService = Boolean(secretKey && authHeader === `Bearer ${secretKey}`);

    const email = isService ? (body?.record?.email || body?.email) : user?.email;
    const name = isService
      ? (body?.record?.raw_user_meta_data?.full_name || body?.name || 'Cricket Fan')
      : (user?.user_metadata?.full_name || 'Cricket Fan');

    if (!email) {
      return jsonResponse({ error: 'Unauthorized or missing email.' }, 401);
    }

    const brevoApiKey = Deno.env.get('BREVO_API_KEY');
    const senderEmail = Deno.env.get('BREVO_SENDER_EMAIL');
    const senderName = Deno.env.get('BREVO_SENDER_NAME') || 'Stadium3D India';

    if (!brevoApiKey || !senderEmail) {
      return jsonResponse({ error: 'Brevo environment variables not configured.' }, 500);
    }

    const htmlContent = `
      <div style="font-family:Inter,Arial,sans-serif;background:#070b14;color:#f8fafc;padding:28px;border-radius:12px;max-width:580px;margin:0 auto">
        <h1 style="margin:0 0 8px;color:#f59e0b">Welcome to Stadium3D India, ${escapeHtml(name)}!</h1>
        <p style="color:#cbd5e1;line-height:1.6">
          Your account is ready. You can now explore India's 4 iconic cricket stadiums in 3D, click any seat to preview the exact pitch eye-view, and book tickets securely.
        </p>
        <p style="color:#94a3b8;font-size:13px">
          Note: Make sure your email address is verified before proceeding to checkout.
        </p>
      </div>
    `;

    const resp = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': brevoApiKey,
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify({
        sender: { name: senderName, email: senderEmail },
        to: [{ email, name }],
        subject: 'Welcome to Stadium3D India!',
        htmlContent
      })
    });

    if (!resp.ok) {
      const errText = await resp.text();
      return jsonResponse({ error: 'Brevo API failed', details: errText }, 502);
    }

    return jsonResponse({ sent: true });
  } catch (err) {
    return jsonResponse({ error: err instanceof Error ? err.message : 'Unexpected error' }, 500);
  }
});
