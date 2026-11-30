import { type NextRequest } from 'next/server';
import { updateAdoptionApplicationSchema } from '@kinnipaw/contracts';
import { sanitizeInput } from '@kinnipaw/utils';
import { createClient } from '@/lib/supabase/server';
import {
  CACHE_PRIVATE_NO_STORE,
  apiError,
  apiOk,
  createRequestId,
  enforceRateLimit,
  logServerError,
  parseJsonBody,
  parseUuidParam,
} from '@/lib/api/http';
import { RATE_LIMIT_PRESETS } from '@/lib/security/rate-limit';

interface ListingRelation {
  id: string;
  listed_by: string;
  listing_status: string;
}

const ALLOWED_TRANSITIONS: Record<string, readonly string[]> = {
  submitted: ['under_review', 'approved', 'rejected', 'withdrawn'],
  under_review: ['approved', 'rejected', 'withdrawn'],
  approved: [],
  rejected: [],
  withdrawn: [],
};

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const requestId = createRequestId();

  try {
    const { id } = await params;
    const idCheck = parseUuidParam(id, 'application ID', requestId);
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
      'adoption:applications:get',
      RATE_LIMIT_PRESETS.read,
      requestId,
      user.id
    );
    if (rl.response) return rl.response;

    const [appRes, historyRes] = await Promise.all([
      supabase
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
          listing:adoption_listings(
            id,
            listed_by,
            listing_status,
            animal:animals(
              *,
              species:species(common_name),
              media:animal_media(media_url, is_primary)
            )
          )
        `)
        .eq('id', idCheck.value)
        .maybeSingle(),
      supabase
        .from('adoption_status_history')
        .select('*')
        .eq('application_id', idCheck.value)
        .order('changed_at', { ascending: true })
        .limit(100),
    ]);

    if (appRes.error) {
      logServerError('adoption:applications:id:GET', requestId, appRes.error);
      return apiError('DATABASE_ERROR', 'Failed to load application.', requestId, 500, null, rl.headers);
    }

    const application = appRes.data;
    if (!application) {
      return apiError('NOT_FOUND', 'Application not found.', requestId, 404, null, rl.headers);
    }

    const rawListing = (application as { listing?: ListingRelation | ListingRelation[] | null }).listing;
    const listing = Array.isArray(rawListing) ? rawListing[0] : rawListing;

    if (application.applicant_id !== user.id && listing?.listed_by !== user.id) {
      return apiError('FORBIDDEN', 'Access denied to this application.', requestId, 403, null, rl.headers);
    }

    if (historyRes.error) {
      logServerError('adoption:applications:id:GET:history', requestId, historyRes.error);
    }

    return apiOk(
      { ...application, history: historyRes.data ?? [] },
      requestId,
      {
        cacheControl: CACHE_PRIVATE_NO_STORE,
        headers: rl.headers,
      }
    );
  } catch (err: unknown) {
    logServerError('adoption:applications:id:GET', requestId, err);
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
    const idCheck = parseUuidParam(id, 'application ID', requestId);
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
      'adoption:applications:update',
      RATE_LIMIT_PRESETS.mutation,
      requestId,
      user.id
    );
    if (rl.response) return rl.response;

    const body = await parseJsonBody(request, updateAdoptionApplicationSchema, requestId);
    if (!body.ok) return body.response;

    const { data: application, error: appError } = await supabase
      .from('adoption_applications')
      .select(`
        id,
        applicant_id,
        application_status,
        listing:adoption_listings(id, listed_by, listing_status)
      `)
      .eq('id', idCheck.value)
      .maybeSingle();

    if (appError) {
      logServerError('adoption:applications:id:PATCH:fetch', requestId, appError);
      return apiError('DATABASE_ERROR', 'Failed to load application.', requestId, 500, null, rl.headers);
    }

    if (!application) {
      return apiError('NOT_FOUND', 'Application not found.', requestId, 404, null, rl.headers);
    }

    const rawListing = (application as { listing?: ListingRelation | ListingRelation[] | null }).listing;
    const listing = Array.isArray(rawListing) ? rawListing[0] : rawListing;

    const isLister = listing?.listed_by === user.id;
    const isApplicant = application.applicant_id === user.id;

    if (!isLister && !isApplicant) {
      return apiError('FORBIDDEN', 'Access denied to this application.', requestId, 403, null, rl.headers);
    }

    const currentStatus = application.application_status;
    const newStatus = body.data.application_status;

    // Role checks for permitted actions
    if (newStatus === 'withdrawn' && !isApplicant) {
      return apiError(
        'FORBIDDEN',
        'Only the applicant can withdraw an application.',
        requestId,
        403,
        null,
        rl.headers
      );
    }

    if ((newStatus === 'approved' || newStatus === 'rejected' || newStatus === 'under_review') && !isLister) {
      return apiError(
        'FORBIDDEN',
        'Only the listing owner can review applications.',
        requestId,
        403,
        null,
        rl.headers
      );
    }

    // State machine transition guard: reject invalid transitions (e.g., approving withdrawn/rejected/approved apps)
    const allowedNext = ALLOWED_TRANSITIONS[currentStatus] ?? [];
    if (!allowedNext.includes(newStatus)) {
      return apiError(
        'CONFLICT',
        `Cannot transition application from '${currentStatus}' to '${newStatus}'.`,
        requestId,
        409,
        null,
        rl.headers
      );
    }

    // Cannot approve an application when the listing is already adopted or closed
    if (
      newStatus === 'approved' &&
      (!listing || listing.listing_status === 'adopted' || listing.listing_status === 'closed')
    ) {
      return apiError(
        'CONFLICT',
        'Cannot approve application because this listing has already been adopted or closed.',
        requestId,
        409,
        null,
        rl.headers
      );
    }

    const { data: updatedApp, error: updateError } = await supabase
      .from('adoption_applications')
      .update({ application_status: newStatus })
      .eq('id', idCheck.value)
      .select()
      .single();

    if (updateError) {
      logServerError('adoption:applications:id:PATCH:update', requestId, updateError);
      return apiError('DATABASE_ERROR', 'Failed to update application status.', requestId, 400, null, rl.headers);
    }

    // If approved, transition the listing status to adopted
    if (newStatus === 'approved' && listing?.id) {
      const { error: listingUpdateError } = await supabase
        .from('adoption_listings')
        .update({ listing_status: 'adopted' })
        .eq('id', listing.id)
        .eq('listed_by', user.id);

      if (listingUpdateError) {
        logServerError('adoption:applications:id:PATCH:listing', requestId, listingUpdateError);
      }
    }

    // DB trigger trg_adoption_status_history records status transitions automatically.
    // Update notes on the trigger-created history row instead of inserting a duplicate row.
    if (body.data.notes) {
      const sanitizedNotes = sanitizeInput(body.data.notes);
      const { data: latestHistory } = await supabase
        .from('adoption_status_history')
        .select('id')
        .eq('application_id', idCheck.value)
        .order('changed_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (latestHistory) {
        const { error: notesError } = await supabase
          .from('adoption_status_history')
          .update({ notes: sanitizedNotes })
          .eq('id', latestHistory.id);

        if (notesError) {
          logServerError('adoption:applications:id:PATCH:notes', requestId, notesError);
        }
      }
    }

    return apiOk(updatedApp, requestId, {
      cacheControl: CACHE_PRIVATE_NO_STORE,
      headers: rl.headers,
    });
  } catch (err: unknown) {
    logServerError('adoption:applications:id:PATCH', requestId, err);
    return apiError('INTERNAL_SERVER_ERROR', 'An unexpected server error occurred.', requestId, 500);
  }
}
