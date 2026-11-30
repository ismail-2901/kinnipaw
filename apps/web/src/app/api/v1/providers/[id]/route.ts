import { type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import {
  CACHE_PUBLIC_SHORT,
  apiError,
  apiOk,
  createRequestId,
  enforceRateLimit,
  logServerError,
  parseUuidParam,
} from '@/lib/api/http';
import { RATE_LIMIT_PRESETS } from '@/lib/security/rate-limit';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const requestId = createRequestId();

  try {
    const { id } = await params;
    const idCheck = parseUuidParam(id, 'provider ID', requestId);
    if (!idCheck.ok) return idCheck.response;

    const rl = enforceRateLimit(request, 'providers:get', RATE_LIMIT_PRESETS.read, requestId);
    if (rl.response) return rl.response;

    const supabase = await createClient();

    const { data: provider, error } = await supabase
      .from('provider_profiles')
      .select(`
        id,
        user_id,
        provider_type,
        public_name,
        verification_status,
        public_address,
        description,
        created_at,
        services:provider_services(id, service_name, description, price_range_description, is_active),
        reviews:provider_reviews(
          id,
          rating,
          body,
          created_at,
          reviewer:profiles(id, username, display_name, avatar_path)
        )
      `)
      .eq('id', idCheck.value)
      .maybeSingle();

    if (error) {
      logServerError('providers:id:GET', requestId, error);
      return apiError('DATABASE_ERROR', 'Failed to load provider profile.', requestId, 500, null, rl.headers);
    }

    if (!provider) {
      return apiError('NOT_FOUND', 'Provider not found.', requestId, 404, null, rl.headers);
    }

    const ratings = Array.isArray(provider.reviews)
      ? provider.reviews.map((r: { rating: number }) => r.rating)
      : [];
    const avgRating =
      ratings.length > 0
        ? Number.parseFloat((ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(1))
        : null;

    return apiOk(
      {
        ...provider,
        average_rating: avgRating,
        review_count: ratings.length,
      },
      requestId,
      {
        cacheControl: CACHE_PUBLIC_SHORT,
        headers: rl.headers,
      }
    );
  } catch (err: unknown) {
    logServerError('providers:id:GET', requestId, err);
    return apiError('INTERNAL_SERVER_ERROR', 'An unexpected server error occurred.', requestId, 500);
  }
}
