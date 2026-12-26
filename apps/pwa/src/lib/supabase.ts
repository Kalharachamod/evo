import { createClient } from '@supabase/supabase-js';

/**
 * Supabase (free tier): farmer accounts (Auth) and their data (Postgres).
 * Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in apps/pwa/.env (see services/supabase/README.md).
 * Without them EVO still works, but only on this phone (no login).
 */
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const cloudEnabled = !!(url && key);

export const supabase = cloudEnabled
  ? createClient(url!, key!, {
      auth: { persistSession: true, autoRefreshToken: true, storageKey: 'evo-auth' },
    })
  : null;
