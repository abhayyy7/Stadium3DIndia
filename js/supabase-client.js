import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { CONFIG, isSupabaseConfigured } from './config.js';

let client = null;

/**
 * Returns the singleton Supabase browser client, or null if placeholder keys
 * have not yet been replaced in js/config.js.
 */
export function getSupabase() {
  if (!isSupabaseConfigured()) return null;
  if (!client) {
    client = createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_PUBLISHABLE_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    });
  }
  return client;
}

export { isSupabaseConfigured };
