import { type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import {
  apiError,
  apiOk,
  CACHE_PUBLIC_STATIC,
  createRequestId,
  enforceRateLimit,
  logServerError,
} from '@/lib/api/http';
import { RATE_LIMIT_PRESETS } from '@/lib/security/rate-limit';

export async function GET(request: NextRequest) {
  const requestId = createRequestId();

  try {
    const rl = enforceRateLimit(
      request,
      'taxonomy.species.get',
      RATE_LIMIT_PRESETS.read,
      requestId
    );
    if (rl.response) return rl.response;

    const supabase = await createClient();
    const { data, error } = await supabase
      .from('species')
      .select('id, name, common_name, scientific_name, slug, is_domestic, jurisdiction_notes')
      .eq('is_active', true)
      .order('name', { ascending: true });

    if (error) {
      logServerError('taxonomy.species.get', requestId, error);
      return apiError(
        'DATABASE_ERROR',
        'Failed to load species taxonomy.',
        requestId,
        500,
        undefined,
        rl.headers
      );
    }

    return apiOk(data ?? [], requestId, {
      cacheControl: CACHE_PUBLIC_STATIC,
      headers: rl.headers,
    });
  } catch (err: unknown) {
    logServerError('taxonomy.species.get', requestId, err);
    return apiError('INTERNAL_ERROR', 'An unexpected error occurred.', requestId, 500);
  }
}
