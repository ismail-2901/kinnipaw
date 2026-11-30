import { type NextRequest } from 'next/server';
import { createAdoptionApplicationSchema } from '@kinnipaw/contracts';
import { createClient } from '@/lib/supabase/server';
import {
  CACHE_PRIVATE_NO_STORE,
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

export async function GET(request: NextRequest) {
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

    const rl = enforceRateLimit(
      request,
      'adoption:applications:list',
      RATE_LIMIT_PRESETS.read,
      requestId,
      user.id
    );
    if (rl.response) return rl.response;

    const { searchParams } = new URL(request.url);
    const role = searchParams.get('role') || 'applicant';
    const limit = parseLimitParam(searchParams.get('limit'), 30, 50);

    if (role !== 'applicant' && role !== 'lister') {
      return apiError('VALIDATION_ERROR', 'Invalid role parameter. Expected applicant or lister.', requestId, 400, null, rl.headers);
    }

    if (role === 'lister') {
      // Strictly filter to applications for listings owned by this user
      const { data: applications, error } = await supabase
        .from('adoption_applications')
        .select(`
          id,
          listing_id,
          applicant_id,
          application_status,
          answers,
          submitted_at,
          updated_at,
          applicant:profiles(id, username, display_name, avatar_path, city, area_label),
          listing:adoption_listings!inner(
            id,
            listed_by,
            listing_status,
            animal:animals(id, name, species:species(common_name))
          )
        `)
        .eq('listing.listed_by', user.id)
        .order('submitted_at', { ascending: false })
        .limit(limit);

      if (error) {
        logServerError('adoption:applications:GET:lister', requestId, error);
        return apiError('DATABASE_ERROR', 'Failed to load incoming applications.', requestId, 500, null, rl.headers);
      }

      return apiOk(applications ?? [], requestId, {
        cacheControl: CACHE_PRIVATE_NO_STORE,
        headers: rl.headers,
      });
    }

    // Default: My applications as applicant
    const { data: applications, error } = await supabase
      .from('adoption_applications')
      .select(`
        id,
        listing_id,
        applicant_id,
        application_status,
        answers,
        submitted_at,
        updated_at,
        listing:adoption_listings(
          id,
          listing_status,
          listed_by,
          animal:animals(id, name, species:species(common_name))
        )
      `)
      .eq('applicant_id', user.id)
      .order('submitted_at', { ascending: false })
      .limit(limit);

    if (error) {
      logServerError('adoption:applications:GET:applicant', requestId, error);
      return apiError('DATABASE_ERROR', 'Failed to load your adoption applications.', requestId, 500, null, rl.headers);
    }

    return apiOk(applications ?? [], requestId, {
      cacheControl: CACHE_PRIVATE_NO_STORE,
      headers: rl.headers,
    });
  } catch (err: unknown) {
    logServerError('adoption:applications:GET', requestId, err);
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

    const rl = enforceRateLimit(
      request,
      'adoption:applications:create',
      RATE_LIMIT_PRESETS.mutation,
      requestId,
      user.id
    );
    if (rl.response) return rl.response;

    const body = await parseJsonBody(request, createAdoptionApplicationSchema, requestId);
    if (!body.ok) return body.response;

    // Parallelize listing lookup and duplicate active application check
    const [listingRes, existingAppRes] = await Promise.all([
      supabase
        .from('adoption_listings')
        .select('id, listed_by, listing_status')
        .eq('id', body.data.listing_id)
        .maybeSingle(),
      supabase
        .from('adoption_applications')
        .select('id')
        .eq('listing_id', body.data.listing_id)
        .eq('applicant_id', user.id)
        .not('application_status', 'in', '("rejected","withdrawn")')
        .maybeSingle(),
    ]);

    if (listingRes.error || existingAppRes.error) {
      logServerError(
        'adoption:applications:POST:precheck',
        requestId,
        listingRes.error ?? existingAppRes.error
      );
      return apiError('DATABASE_ERROR', 'Failed to verify listing eligibility.', requestId, 500, null, rl.headers);
    }

    const listing = listingRes.data;
    if (!listing) {
      return apiError('NOT_FOUND', 'Adoption listing not found.', requestId, 404, null, rl.headers);
    }

    if (listing.listed_by === user.id) {
      return apiError('FORBIDDEN', 'Cannot apply to adopt your own animal.', requestId, 403, null, rl.headers);
    }

    if (listing.listing_status !== 'active') {
      return apiError(
        'CONFLICT',
        'Listing is no longer accepting applications.',
        requestId,
        409,
        null,
        rl.headers
      );
    }

    if (existingAppRes.data) {
      return apiError(
        'CONFLICT',
        'You already have an active application for this listing.',
        requestId,
        409,
        null,
        rl.headers
      );
    }

    const applicationPayload = {
      listing_id: body.data.listing_id,
      applicant_id: user.id,
      application_status: 'submitted' as const,
      answers: body.data.answers as any,
    };

    const { data: application, error } = await supabase
      .from('adoption_applications')
      .insert(applicationPayload)
      .select()
      .single();

    if (error) {
      logServerError('adoption:applications:POST', requestId, error);
      return apiError('DATABASE_ERROR', 'Failed to submit adoption application.', requestId, 400, null, rl.headers);
    }

    return apiCreated(application, requestId, rl.headers);
  } catch (err: unknown) {
    logServerError('adoption:applications:POST', requestId, err);
    return apiError('INTERNAL_SERVER_ERROR', 'An unexpected server error occurred.', requestId, 500);
  }
}
