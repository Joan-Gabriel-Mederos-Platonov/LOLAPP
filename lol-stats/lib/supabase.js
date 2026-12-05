import { createClient } from '@supabase/supabase-js';

let client;
export function db() {
  if (!client) {
    client = createClient(
      new URL(process.env.SUPABASE_URL.trim()).origin,
      process.env.SUPABASE_SERVICE_ROLE_KEY.trim(),
      {
        auth: { persistSession: false },
        global: {
          fetch: (url, options = {}) => fetch(url, { ...options, cache: 'no-store' }),
        },
      }
    );
  }
  return client;
}
