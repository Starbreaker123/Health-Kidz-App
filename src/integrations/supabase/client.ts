import { createClient } from '@supabase/supabase-js';
import type { Database } from './types';

const url = import.meta.env.VITE_SUPABASE_URL?.trim();
const key = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();
const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);
export const isLocalWorkspace = loopback && !url && !key;
export const supabase = url && key && URL.canParse(url) && /^https?:\/\//i.test(url)
  ? createClient<Database>(url, key, { auth: { flowType: 'pkce' } })
  : null;

// Recovery must update the account identified by the email link, even when a
// different family already has a session in this browser.
export function createRecoveryAuth() {
  return createClient<Database>(url, key, {
    auth: {
      storageKey: 'healthkidz-password-recovery',
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  }).auth;
}
