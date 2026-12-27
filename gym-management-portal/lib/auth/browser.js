import { createBrowserClient } from '@supabase/ssr';

/**
 * Browser-side Supabase client used only on the login page / logout action.
 */
export function createSupabaseBrowserClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !publishableKey) {
    throw new Error('Supabase public environment variables are not configured.');
  }
  return createBrowserClient(url, publishableKey);
}
