import { NextRequest } from 'next/server';
import { aiListingAssistSchema } from '@kinnipaw/contracts';
import { sanitizeInput } from '@kinnipaw/utils';
import { createClient } from '@/lib/supabase/server';
import { generateListingCopy } from '@/lib/ai/provider';
import {
  apiError,
  apiOk,
  CACHE_PRIVATE_NO_STORE,
  createRequestId,
  enforceRateLimit,
  logServerError,
  parseJsonBody,
} from '@/lib/api/http';
import { RATE_LIMIT_PRESETS } from '@/lib/security/rate-limit';

export async function POST(request: NextRequest) {
  const requestId = createRequestId();

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return apiError('UNAUTHENTICATED', 'Authentication required.', requestId, 401);
    }

    const limitCheck = enforceRateLimit(
      request,
      'ai:listing-assist',
      RATE_LIMIT_PRESETS.ai,
      requestId,
      user.id
    );
    if (limitCheck.response) return limitCheck.response;

    const parsed = await parseJsonBody(request, aiListingAssistSchema, requestId);
    if (!parsed.ok) return parsed.response;

    const result = await generateListingCopy({
      name: sanitizeInput(parsed.data.name),
      species: sanitizeInput(parsed.data.species),
      breed: parsed.data.breed ? sanitizeInput(parsed.data.breed) : undefined,
      traits: parsed.data.traits?.slice(0, 10).map((t) => sanitizeInput(t)),
      specialNeeds: parsed.data.special_needs
        ? sanitizeInput(parsed.data.special_needs)
        : undefined,
    });

    if (!result.allowed) {
      return apiError(
        'WILDLIFE_PROHIBITED',
        result.rejection_reason ||
          'Protected wildlife cannot be listed under Wildlife (Conservation and Security) Act, 2026.',
        requestId,
        403,
        { wildlife_notice: result.wildlife_notice },
        limitCheck.headers
      );
    }

    const { error: jobErr } = await supabase.from('ai_jobs').insert({
      job_type: 'listing_assist',
      status: 'completed',
      requested_by: user.id,
      input_payload: {
        species: sanitizeInput(parsed.data.species),
        has_breed: Boolean(parsed.data.breed),
        trait_count: parsed.data.traits?.length ?? 0,
      },
      output_payload: { generated: true },
      provider_name: 'kinnipaw-listing-v2',
      tokens_used: 0,
    });

    if (jobErr) {
      logServerError('ai/listing-assist:audit', requestId, jobErr);
    }

    return apiOk(
      {
        suggested_description: result.description,
        disclaimer:
          'AI-generated suggestion. Please review for accuracy and non-commercial compliance before publishing.',
      },
      requestId,
      {
        cacheControl: CACHE_PRIVATE_NO_STORE,
        headers: limitCheck.headers,
      }
    );
  } catch (err) {
    logServerError('ai/listing-assist', requestId, err);
    return apiError(
      'INTERNAL_SERVER_ERROR',
      'Unable to generate listing copy right now.',
      requestId,
      500
    );
  }
}
