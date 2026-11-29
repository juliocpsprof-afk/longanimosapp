import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
const publicConfig = z.object({
  url: z.url().refine((value) => {
    const url = new URL(value);
    return (
      url.protocol === 'https:' ||
      (url.protocol === 'http:' &&
        ['localhost', '127.0.0.1'].includes(url.hostname))
    );
  }),
  publishableKey: z.string().startsWith('sb_publishable_').min(20),
});
// Sessão em memória: recarregar a página exige nova autenticação.
export function createPublicSupabaseClient(input: unknown) {
  const config = publicConfig.parse(input);
  return createClient(config.url, config.publishableKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: true,
      detectSessionInUrl: false,
    },
  });
}
