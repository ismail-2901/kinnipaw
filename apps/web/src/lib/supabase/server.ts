import { createServerClient } from '@supabase/ssr';
import { cookies, headers } from 'next/headers';

export async function createClient() {
  const [cookieStore, headerStore] = await Promise.all([cookies(), headers()]);
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'http://127.0.0.1:54321';
  const supabaseAnonKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.e30.placeholder';

  const authHeader = headerStore.get('authorization');
  const globalHeaders: Record<string, string> = {};
  if (authHeader && authHeader.toLowerCase().startsWith('bearer ')) {
    globalHeaders['Authorization'] = authHeader;
  }

  return createServerClient(supabaseUrl, supabaseAnonKey, {
    global: Object.keys(globalHeaders).length > 0 ? { headers: globalHeaders } : undefined,
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet: Array<{ name: string; value: string; options?: Record<string, unknown> }>) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options as Parameters<typeof cookieStore.set>[2])
          );
        } catch {
          // Called from a Server Component — proxy refreshes session cookies.
        }
      },
    },
  });
}
