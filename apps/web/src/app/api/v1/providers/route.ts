import { type NextRequest } from 'next/server';
import { createProviderProfileSchema } from '@kinnipaw/contracts';
import { sanitizeInput } from '@kinnipaw/utils';
import { createClient } from '@/lib/supabase/server';
import {
  CACHE_PUBLIC_SHORT,
  apiCreated,
  apiError,
  apiOk,
  createRequestId,
  enforceRateLimit,
  escapeIlike,
  logServerError,
  parseJsonBody,
  parseLimitParam,
} from '@/lib/api/http';
import { RATE_LIMIT_PRESETS } from '@/lib/security/rate-limit';

const VALID_PROVIDER_TYPES = new Set([
  'veterinarian',
  'groomer',
  'trainer',
  'boarding',
  'clinic',
  'other',
]);

const SAFE_PROVIDER_COLUMNS =
  'id, user_id, organization_id, provider_type, public_name, verification_status, public_address, description, created_at, updated_at';

export async function GET(request: NextRequest) {
  const requestId = createRequestId();

  try {
    const rl = enforceRateLimit(request, 'providers:list', RATE_LIMIT_PRESETS.search, requestId);
    if (rl.response) return rl.response;

    const { searchParams } = new URL(request.url);
    const limit = parseLimitParam(searchParams.get('limit'), 20, 50);
    const type = searchParams.get('type');
    const city = searchParams.get('city');

    if (type && !VALID_PROVIDER_TYPES.has(type)) {
      return apiError('VALIDATION_ERROR', 'Invalid provider type filter.', requestId, 400, null, rl.headers);
    }

    const supabase = await createClient();

    let query = supabase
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
        services:provider_services(id, service_name, price_range_description),
        reviews:provider_reviews(rating)
      `)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (type) {
      query = query.eq('provider_type', type);
    }

    if (city) {
      const escapedCity = escapeIlike(city);
      if (escapedCity.length > 0) {
        query = query.ilike('public_address', `%${escapedCity}%`);
      }
    }

    const { data: providers, error } = await query;

    if (error) {
      logServerError('providers:GET', requestId, error);
      return apiError('DATABASE_ERROR', 'Failed to load care providers.', requestId, 500, null, rl.headers);
    }

    const formatted = (providers ?? []).map((p) => {
      const ratings = Array.isArray(p.reviews)
        ? p.reviews.map((r: { rating: number }) => r.rating)
        : [];
      const avgRating =
        ratings.length > 0
          ? Number.parseFloat((ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(1))
          : null;
      return {
        ...p,
        average_rating: avgRating,
        review_count: ratings.length,
      };
    });

    return apiOk(formatted, requestId, {
      cacheControl: CACHE_PUBLIC_SHORT,
      headers: rl.headers,
    });
  } catch (err: unknown) {
    logServerError('providers:GET', requestId, err);
    return apiError('INTERNAL_SERVER_ERROR', 'An unexpected server error occurred.', requestId, 500);
  }
}

export async function POST(request: NextRequest) {
  const requestId = createRequestId();

  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return apiError('UNAUTHENTICATED', 'Authentication required.', requestId, 401);
    }

    const rl = enforceRateLimit(request, 'providers:create', RATE_LIMIT_PRESETS.mutation, requestId, user.id);
    if (rl.response) return rl.response;

    const body = await parseJsonBody(request, createProviderProfileSchema, requestId);
    if (!body.ok) return body.response;

    const providerPayload = {
      user_id: user.id,
      provider_type: body.data.provider_type,
      public_name: sanitizeInput(body.data.public_name),
      public_address: body.data.public_address ? sanitizeInput(body.data.public_address) : null,
      description: body.data.description ? sanitizeInput(body.data.description) : null,
      vet_credentials: (body.data.vet_credentials ?? null) as any,
      verification_status: 'unverified' as const,
    };

    const { data: provider, error } = await supabase
      .from('provider_profiles')
      .insert(providerPayload)
      .select(SAFE_PROVIDER_COLUMNS)
      .single();

    if (error) {
      logServerError('providers:POST', requestId, error);
      return apiError('DATABASE_ERROR', 'Failed to create provider profile.', requestId, 400, null, rl.headers);
    }

    return apiCreated(provider, requestId, rl.headers);
  } catch (err: unknown) {
    logServerError('providers:POST', requestId, err);
    return apiError('INTERNAL_SERVER_ERROR', 'An unexpected server error occurred.', requestId, 500);
  }
}
