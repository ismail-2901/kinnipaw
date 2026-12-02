import { KinnipawApiClient } from '@kinnipaw/api-client';
import { supabase } from './supabase';

export function createMobileApiClient(): KinnipawApiClient {
  const baseUrl = process.env.EXPO_PUBLIC_API_URL;
  if (!baseUrl) {
    throw new Error('This action is unavailable because EXPO_PUBLIC_API_URL is not configured.');
  }

  return new KinnipawApiClient({
    baseUrl,
    getAuthToken: async () => {
      const { data: { session } } = await supabase.auth.getSession();
      return session?.access_token ?? null;
    },
  });
}
