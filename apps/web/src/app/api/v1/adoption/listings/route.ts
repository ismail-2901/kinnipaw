import { type NextRequest } from 'next/server';
import { createAdoptionListingSchema } from '@kinnipaw/contracts';
import { isSpeciesEligibleForAdoption } from '@kinnipaw/domain';
import { sanitizeInput } from '@kinnipaw/utils';
import { createClient } from '@/lib/supabase/server';
import {
  CACHE_PUBLIC_SHORT,
  apiCreated,
  apiError,
  apiOk,
  createRequestId,
  enforceRateLimit,
  logServerError,
  parseJsonBody,
  parseLimitParam,
} from '@/lib/api/http';
import { RATE_LIMIT_PRESETS } from '@/lib/security/rate-limit';

const VALID_LISTING_STATUSES = new Set(['draft', 'active', 'paused', 'closed', 'adopted']);

interface SpeciesRelation {
  is_domestic?: boolean | null;
  common_name?: string | null;
  name?: string | null;
}

export async function GET(request: NextRequest) {
  const requestId = createRequestId();

  try {
    const rl = enforceRateLimit(request, 'adoption:listings:list', RATE_LIMIT_PRESETS.search, requestId);
    if (rl.response) return rl.response;

    const { searchParams } = new URL(request.url);
    const limit = parseLimitParam(searchParams.get('limit'), 20, 50);
    const cursor = searchParams.get('cursor');
    const species = searchParams.get('species')?.trim();
    const status = searchParams.get('status') || 'active';

    if (!VALID_LISTING_STATUSES.has(status)) {
      return apiError('VALIDATION_ERROR', 'Invalid listing status filter.', requestId, 400, null, rl.headers);
    }

    if (cursor && Number.isNaN(Date.parse(cursor))) {
      return apiError('VALIDATION_ERROR', 'Invalid cursor format.', requestId, 400, null, rl.headers);
    }

    const supabase = await createClient();

    let query = supabase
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
          id,
          name,
          species_id,
          breed_id,
          sex,
          size_category,
          date_of_birth,
          bio,
          species:species(id, common_name, scientific_name, is_domestic),
          breed:breeds(id, name),
          media:animal_media(id, media_url, is_primary)
        )
      `)
      .eq('listing_status', status)
      .order('created_at', { ascending: false })
      .limit(limit + 1);

    if (cursor) {
      query = query.lt('created_at', cursor);
    }

    const { data: listings, error } = await query;

    if (error) {
      logServerError('adoption:listings:GET', requestId, error);
      return apiError('DATABASE_ERROR', 'Failed to load adoption listings.', requestId, 500, null, rl.headers);
    }

    let filtered = listings ?? [];
    if (species) {
      const targetSpecies = species.toLowerCase();
      filtered = filtered.filter((l: any) => {
        const sp = Array.isArray(l.animal?.species) ? l.animal.species[0] : l.animal?.species;
        return sp?.common_name?.toLowerCase() === targetSpecies;
      });
    }

    const hasMore = filtered.length > limit;
    const items = hasMore ? filtered.slice(0, limit) : filtered;
    const nextCursor = hasMore && items.length > 0 ? items[items.length - 1].created_at : null;

    return apiOk(items, requestId, {
      nextCursor,
      cacheControl: CACHE_PUBLIC_SHORT,
      headers: rl.headers,
    });
  } catch (err: unknown) {
    logServerError('adoption:listings:GET', requestId, err);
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
      return apiError('UNAUTHENTICATED', 'Authentication required to list for adoption.', requestId, 401);
    }

    const rl = enforceRateLimit(
      request,
      'adoption:listings:create',
      RATE_LIMIT_PRESETS.mutation,
      requestId,
      user.id
    );
    if (rl.response) return rl.response;

    const body = await parseJsonBody(request, createAdoptionListingSchema, requestId);
    if (!body.ok) return body.response;

    // AGENTS.md §14: Species and jurisdiction safety check (fail CLOSED)
    const { data: animal, error: animalError } = await supabase
      .from('animals')
      .select('id, owner_id, species:species(is_domestic, common_name, name)')
      .eq('id', body.data.animal_id)
      .maybeSingle();

    if (animalError) {
      logServerError('adoption:listings:POST:animal', requestId, animalError);
      return apiError('DATABASE_ERROR', 'Failed to verify animal eligibility.', requestId, 500, null, rl.headers);
    }

    if (!animal) {
      return apiError('NOT_FOUND', 'Animal record not found.', requestId, 404, null, rl.headers);
    }

    if (animal.owner_id !== user.id) {
      return apiError(
        'FORBIDDEN',
        'You can only list animals registered to your account.',
        requestId,
        403,
        null,
        rl.headers
      );
    }

    const rawSpecies = (animal as { species?: SpeciesRelation | SpeciesRelation[] | null }).species;
    const speciesInfo = Array.isArray(rawSpecies) ? rawSpecies[0] : rawSpecies;
    const speciesName = (speciesInfo?.common_name ?? speciesInfo?.name ?? '').trim();

    if (
      !speciesInfo ||
      speciesInfo.is_domestic !== true ||
      !speciesName ||
      !isSpeciesEligibleForAdoption(speciesName, speciesInfo.is_domestic !== true)
    ) {
      return apiError(
        'FORBIDDEN',
        'Adoption listing of protected, non-domestic, or unverified wildlife species is prohibited under the Wildlife (Conservation and Security) Act, 2026 (Act No. 86 of 2026).',
        requestId,
        403,
        null,
        rl.headers
      );
    }

    const listingPayload = {
      animal_id: body.data.animal_id,
      listed_by: user.id,
      listing_status: body.data.listing_status,
      description: body.data.description ? sanitizeInput(body.data.description) : null,
      adoption_requirements: body.data.adoption_requirements
        ? sanitizeInput(body.data.adoption_requirements)
        : null,
      fee_description: body.data.fee_description ? sanitizeInput(body.data.fee_description) : null,
      listed_at: body.data.listing_status === 'active' ? new Date().toISOString() : null,
    };

    const { data: listing, error } = await supabase
      .from('adoption_listings')
      .insert(listingPayload)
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
        animal:animals(id, name)
      `)
      .single();

    if (error) {
      logServerError('adoption:listings:POST', requestId, error);
      return apiError('DATABASE_ERROR', 'Failed to create adoption listing.', requestId, 400, null, rl.headers);
    }

    return apiCreated(listing, requestId, rl.headers);
  } catch (err: unknown) {
    logServerError('adoption:listings:POST', requestId, err);
    return apiError('INTERNAL_SERVER_ERROR', 'An unexpected server error occurred.', requestId, 500);
  }
}
