import { type NextRequest } from 'next/server';
import { updateAdoptionListingSchema } from '@kinnipaw/contracts';
import { sanitizeInput } from '@kinnipaw/utils';
import { createClient } from '@/lib/supabase/server';
import {
  CACHE_PRIVATE_NO_STORE,
  CACHE_PUBLIC_SHORT,
  apiError,
  apiOk,
  createRequestId,
  enforceRateLimit,
  logServerError,
  parseJsonBody,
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
    const idCheck = parseUuidParam(id, 'adoption listing ID', requestId);
    if (!idCheck.ok) return idCheck.response;

    const rl = enforceRateLimit(request, 'adoption:listings:get', RATE_LIMIT_PRESETS.read, requestId);
    if (rl.response) return rl.response;

    const supabase = await createClient();

    const { data: listing, error } = await supabase
      .from('adoption_listings')
      .select(`
        id,
        animal_id,
        listed_by,
        organization_id,
        listing_status,
        description,
        adoption_requirements,
        fee_description,
        listed_at,
        created_at,
        updated_at,
        lister:profiles(id, username, display_name, avatar_path, city, area_label),
        animal:animals(
          *,
          species:species(id, common_name, scientific_name),
          breed:breeds(id, name),
          media:animal_media(id, media_url, is_primary)
        )
      `)
      .eq('id', idCheck.value)
      .maybeSingle();

    if (error) {
      logServerError('adoption:listings:id:GET', requestId, error);
      return apiError('DATABASE_ERROR', 'Failed to load adoption listing.', requestId, 500, null, rl.headers);
    }

    if (!listing) {
      return apiError('NOT_FOUND', 'Adoption listing not found.', requestId, 404, null, rl.headers);
    }

    return apiOk(listing, requestId, {
      cacheControl: CACHE_PUBLIC_SHORT,
      headers: rl.headers,
    });
  } catch (err: unknown) {
    logServerError('adoption:listings:id:GET', requestId, err);
    return apiError('INTERNAL_SERVER_ERROR', 'An unexpected server error occurred.', requestId, 500);
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const requestId = createRequestId();

  try {
    const { id } = await params;
    const idCheck = parseUuidParam(id, 'adoption listing ID', requestId);
    if (!idCheck.ok) return idCheck.response;

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return apiError('UNAUTHENTICATED', 'Authentication required.', requestId, 401);
    }

    const rl = enforceRateLimit(
      request,
      'adoption:listings:update',
      RATE_LIMIT_PRESETS.mutation,
      requestId,
      user.id
    );
    if (rl.response) return rl.response;

    const body = await parseJsonBody(request, updateAdoptionListingSchema, requestId);
    if (!body.ok) return body.response;

    const { data: existing, error: fetchError } = await supabase
      .from('adoption_listings')
      .select('id, listed_by, listing_status, listed_at')
      .eq('id', idCheck.value)
      .maybeSingle();

    if (fetchError) {
      logServerError('adoption:listings:id:PATCH:fetch', requestId, fetchError);
      return apiError('DATABASE_ERROR', 'Failed to verify listing ownership.', requestId, 500, null, rl.headers);
    }

    if (!existing) {
      return apiError('NOT_FOUND', 'Adoption listing not found.', requestId, 404, null, rl.headers);
    }

    if (existing.listed_by !== user.id) {
      return apiError('FORBIDDEN', 'Only the listing owner can update this listing.', requestId, 403, null, rl.headers);
    }

    const updates: Record<string, unknown> = {};
    if (body.data.listing_status !== undefined) {
      updates.listing_status = body.data.listing_status;
      if (body.data.listing_status === 'active' && !existing.listed_at) {
        updates.listed_at = new Date().toISOString();
      }
    }
    if (body.data.description !== undefined) {
      updates.description = sanitizeInput(body.data.description);
    }
    if (body.data.adoption_requirements !== undefined) {
      updates.adoption_requirements = sanitizeInput(body.data.adoption_requirements);
    }
    if (body.data.fee_description !== undefined) {
      updates.fee_description = sanitizeInput(body.data.fee_description);
    }

    if (Object.keys(updates).length === 0) {
      return apiError('VALIDATION_ERROR', 'No valid fields provided to update.', requestId, 422, null, rl.headers);
    }

    const { data: listing, error } = await supabase
      .from('adoption_listings')
      .update(updates)
      .eq('id', idCheck.value)
      .eq('listed_by', user.id)
      .select()
      .single();

    if (error) {
      logServerError('adoption:listings:id:PATCH', requestId, error);
      return apiError('DATABASE_ERROR', 'Failed to update adoption listing.', requestId, 400, null, rl.headers);
    }

    return apiOk(listing, requestId, {
      cacheControl: CACHE_PRIVATE_NO_STORE,
      headers: rl.headers,
    });
  } catch (err: unknown) {
    logServerError('adoption:listings:id:PATCH', requestId, err);
    return apiError('INTERNAL_SERVER_ERROR', 'An unexpected server error occurred.', requestId, 500);
  }
}
