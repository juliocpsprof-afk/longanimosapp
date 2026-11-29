import { createPublicSupabaseClient } from './client';
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as
  string | undefined;
export const supabase =
  url && publishableKey
    ? createPublicSupabaseClient({ url, publishableKey })
    : null;
