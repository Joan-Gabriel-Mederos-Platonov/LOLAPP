import { createClient } from '@supabase/supabase-js';

let client;
export function db() {
  if (!client) {
    client = createClient(new URL(process.env.SUPABASE_URL.trim()).origin, process.env.SUPABASE_SERVICE_ROLE_KEY.trim(), {
      auth: { persistSession: false },
      // Next.js guarda en caché las peticiones fetch: aquí lo desactivamos para leer siempre datos frescos
      global: { fetch: (url, options = {}) => fetch(url, { ...options, cache: 'no-store' }) },
    });
  }
  return client;
}

// Supabase devuelve máximo 1000 filas por consulta: esto pagina.
export async function fetchAll(buildQuery) {
  const out = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await buildQuery().range(from, from + 999);
    if (error) throw error;
    out.push(...data);
    if (data.length < 1000) break;
  }
  return out;
}
