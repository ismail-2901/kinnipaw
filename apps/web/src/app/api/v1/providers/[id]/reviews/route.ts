import { type NextRequest } from 'next/server';
import { createProviderReviewSchema } from '@kinnipaw/contracts';
import { sanitizeInput } from '@kinnipaw/utils';
import { createClient } from '@/lib/supabase/server';
import {
  apiCreated,
  apiError,
  createRequestId,
  enforceRateLimit,
  logServerError,
  parseJsonBody,
  parseUuidParam,
} from '@/lib/api/http';
import { RATE_LIMIT_PRESETS } from '@/lib/security/rate-limit';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const requestId = createRequestId();

  try {
    const { id } = await params;
    const idCheck = parseUuidParam(id, 'provider ID', requestId);
    if (!idCheck.ok) return idCheck.response;

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return apiError('UNAUTHENTICATED', 'Authentication required to write reviews.', requestId, 401);
    }

    const rl = enforceRateLimit(
      request,
      'providers:reviews:create',
      RATE_LIMIT_PRESETS.mutation,
      requestId,
      user.id
    );
    if (rl.response) return rl.response;

    const body = await parseJsonBody(request, createProviderReviewSchema, requestId);
    if (!body.ok) return body.response;

    // Verify provider exists and block self-reviews
    const { data: provider, error: providerError } = await supabase
      .from('provider_profiles')
      .select('id, user_id')
      .eq('id', idCheck.value)
      .maybeSingle();

    if (providerError) {
      logServerError('providers:reviews:POST:provider', requestId, providerError);
      return apiError('DATABASE_ERROR', 'Failed to verify provider profile.', requestId, 500, null, rl.headers);
    }

    if (!provider) {
      return apiError('NOT_FOUND', 'Provider profile not found.', requestId, 404, null, rl.headers);
    }

    if (provider.user_id && provider.user_id === user.id) {
      return apiError(
        'FORBIDDEN',
        'You cannot review your own provider profile.',
        requestId,
        403,
        null,
        rl.headers
      );
    }

    const reviewPayload = {
      provider_profile_id: idCheck.value,
      reviewer_id: user.id,
      rating: body.data.rating,
      body: body.data.body ? sanitizeInput(body.data.body) : null,
      is_visible: true,
    };

    const { data: review, error } = await supabase
      .from('provider_reviews')
      .insert(reviewPayload)
      .select('id, provider_profile_id, reviewer_id, rating, body, is_visible, created_at, reviewer:profiles(id, username, display_name)')
      .single();

    if (error) {
      logServerError('providers:reviews:POST', requestId, error);
      if (error.code === '23505') {
        return apiError(
          'CONFLICT',
          'You have already submitted a review for this provider.',
          requestId,
          409,
          null,
          rl.headers
        );
      }
      return apiError('DATABASE_ERROR', 'Failed to submit provider review.', requestId, 400, null, rl.headers);
    }

    return apiCreated(review, requestId, rl.headers);
  } catch (err: unknown) {
    logServerError('providers:reviews:POST', requestId, err);
    return apiError('INTERNAL_SERVER_ERROR', 'An unexpected server error occurred.', requestId, 500);
  }
}
