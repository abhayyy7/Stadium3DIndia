/**
 * Stadium3D India — Public Frontend Configuration
 *
 * SECURITY: Only PUBLIC/PUBLISHABLE keys belong in this file.
 * NEVER put SUPABASE_SECRET_KEY, RAZORPAY_KEY_SECRET, or BREVO_API_KEY here.
 * Those secrets belong ONLY in Supabase Edge Function environment variables.
 */
export const CONFIG = {
  // Replace with your Supabase project URL & publishable (anon) key
  SUPABASE_URL: 'https://esbwkbuhzfkfoplzhlvc.supabase.co',
  SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_0hJrExgfpykjp7Lu-OucaQ_IqxLzHDD',

  // Razorpay TEST mode key id (public)
  RAZORPAY_KEY_ID: 'rzp_test_YOUR_KEY_ID',

  // Base URL of the site (used for email verification & password reset redirects)
  SITE_URL: window.location.origin,

  // Convenience fee rate (server always recomputes authoritatively)
  CONVENIENCE_FEE_RATE: 0.05,
  MAX_SEATS_PER_BOOKING: 10,
  SEAT_HOLD_MINUTES: 10
};

export function isSupabaseConfigured() {
  return (
    Boolean(CONFIG.SUPABASE_URL) &&
    Boolean(CONFIG.SUPABASE_PUBLISHABLE_KEY) &&
    !CONFIG.SUPABASE_URL.includes('YOUR_PROJECT_REF') &&
    !CONFIG.SUPABASE_PUBLISHABLE_KEY.includes('YOUR_SUPABASE_PUBLISHABLE')
  );
}

export function isRazorpayConfigured() {
  return (
    Boolean(CONFIG.RAZORPAY_KEY_ID) &&
    !CONFIG.RAZORPAY_KEY_ID.includes('YOUR_KEY_ID')
  );
}
