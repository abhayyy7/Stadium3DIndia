import { CONFIG } from './config.js';
import { getSupabase, isSupabaseConfigured } from './supabase-client.js';

const NOT_CONFIGURED_MSG =
  'Supabase is not configured yet. Add your SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY in js/config.js.';

export async function getSession() {
  const sb = getSupabase();
  if (!sb) return null;
  const { data, error } = await sb.auth.getSession();
  if (error) return null;
  return data.session;
}

export async function getCurrentUser() {
  const session = await getSession();
  return session?.user || null;
}

export async function getCurrentProfile() {
  const sb = getSupabase();
  const user = await getCurrentUser();
  if (!sb || !user) return null;

  const { data, error } = await sb
    .from('profiles')
    .select('id, full_name, phone, role')
    .eq('id', user.id)
    .maybeSingle();

  if (error) {
    // Fallback to auth metadata if profiles table isn't created yet (e.g. during Phase 1)
    return {
      id: user.id,
      full_name: user.user_metadata?.full_name || user.email?.split('@')[0] || 'Fan',
      phone: user.user_metadata?.phone || '',
      role: 'user'
    };
  }
  return data || {
    id: user.id,
    full_name: user.user_metadata?.full_name || user.email?.split('@')[0] || 'Fan',
    phone: user.user_metadata?.phone || '',
    role: 'user'
  };
}

export function isEmailVerified(user) {
  return Boolean(user && (user.email_confirmed_at || user.confirmed_at));
}

export async function registerUser({ fullName, email, phone, password }) {
  if (!isSupabaseConfigured()) {
    return { error: new Error(NOT_CONFIGURED_MSG) };
  }
  const sb = getSupabase();
  const redirectTo = `${CONFIG.SITE_URL}/login.html?verified=1`;

  const { data, error } = await sb.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: redirectTo,
      data: {
        full_name: fullName,
        phone
      }
    }
  });
  return { data, error };
}

export async function loginUser({ email, password }) {
  if (!isSupabaseConfigured()) {
    return { error: new Error(NOT_CONFIGURED_MSG) };
  }
  const sb = getSupabase();
  const { data, error } = await sb.auth.signInWithPassword({ email, password });
  return { data, error };
}

export async function logoutUser() {
  const sb = getSupabase();
  if (!sb) return { error: null };
  return sb.auth.signOut();
}

export async function resendVerificationEmail(email) {
  if (!isSupabaseConfigured()) {
    return { error: new Error(NOT_CONFIGURED_MSG) };
  }
  const sb = getSupabase();
  return sb.auth.resend({
    type: 'signup',
    email,
    options: {
      emailRedirectTo: `${CONFIG.SITE_URL}/login.html?verified=1`
    }
  });
}

export async function sendPasswordReset(email) {
  if (!isSupabaseConfigured()) {
    return { error: new Error(NOT_CONFIGURED_MSG) };
  }
  const sb = getSupabase();
  return sb.auth.resetPasswordForEmail(email, {
    redirectTo: `${CONFIG.SITE_URL}/reset-password.html`
  });
}

export async function updatePassword(newPassword) {
  if (!isSupabaseConfigured()) {
    return { error: new Error(NOT_CONFIGURED_MSG) };
  }
  const sb = getSupabase();
  return sb.auth.updateUser({ password: newPassword });
}

export function onAuthChange(callback) {
  const sb = getSupabase();
  if (!sb) return { data: { subscription: { unsubscribe() {} } } };
  return sb.auth.onAuthStateChange((event, session) => {
    callback(event, session);
  });
}
