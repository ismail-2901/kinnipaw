import { type NextRequest } from 'next/server';
import { z } from 'zod';
import { updateMatchSchema } from '@kinnipaw/contracts';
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
  parseLimitParam,
  parseUuidParam,
} from '@/lib/api/http';
import { RATE_LIMIT_PRESETS } from '@/lib/security/rate-limit';

const patchMatchBodySchema = updateMatchSchema.extend({
  id: z.string().uuid('Invalid match ID'),
});

interface MatchPostOwner {
  reporter_id: string;
}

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
      'lost-found:matches:list',
      RATE_LIMIT_PRESETS.read,
      requestId,
      user.id
    );
    if (rl.response) return rl.response;

    const { searchParams } = new URL(request.url);
    const limit = parseLimitParam(searchParams.get('limit'), 30, 50);
    const rawPostId = searchParams.get('post_id');

    // Strictly validate post_id as UUID before building PostgREST .or() filter
    let validatedPostId: string | null = null;
    if (rawPostId !== null && rawPostId !== '') {
      const postIdCheck = parseUuidParam(rawPostId, 'post_id', requestId);
      if (!postIdCheck.ok) return postIdCheck.response;
      validatedPostId = postIdCheck.value;
    }

    let query = supabase
      .from('lost_found_matches')
      .select(`
        id,
        lost_post_id,
        found_post_id,
        ai_match_candidate_id,
        match_status,
        confirmed_by,
        confirmed_at,
        confidence_score,
        notes,
        created_at,
        lost_post:lost_found_posts!lost_post_id(
          id,
          report_type,
          description,
          last_seen_area_label,
          incident_date,
          status,
          species:species(common_name)
        ),
        found_post:lost_found_posts!found_post_id(
          id,
          report_type,
          description,
          last_seen_area_label,
          incident_date,
          status,
          species:species(common_name)
        )
      `)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (validatedPostId) {
      query = query.or(`lost_post_id.eq.${validatedPostId},found_post_id.eq.${validatedPostId}`);
    }

    const { data: matches, error } = await query;

    if (error) {
      logServerError('lost-found:matches:GET', requestId, error);
      return apiError('DATABASE_ERROR', 'Failed to load match candidates.', requestId, 500, null, rl.headers);
    }

    return apiOk(matches ?? [], requestId, {
      cacheControl: CACHE_PRIVATE_NO_STORE,
      headers: rl.headers,
    });
  } catch (err: unknown) {
    logServerError('lost-found:matches:GET', requestId, err);
    return apiError('INTERNAL_SERVER_ERROR', 'An unexpected server error occurred.', requestId, 500);
  }
}

export async function PATCH(request: NextRequest) {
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
      'lost-found:matches:update',
      RATE_LIMIT_PRESETS.mutation,
      requestId,
      user.id
    );
    if (rl.response) return rl.response;

    const body = await parseJsonBody(request, patchMatchBodySchema, requestId);
    if (!body.ok) return body.response;

    const idCheck = parseUuidParam(body.data.id, 'match ID', requestId);
    if (!idCheck.ok) return idCheck.response;

    const { data: existingMatch, error: fetchError } = await supabase
      .from('lost_found_matches')
      .select(`
        id,
        lost_post_id,
        found_post_id,
        match_status,
        lost_post:lost_found_posts!lost_post_id(reporter_id),
        found_post:lost_found_posts!found_post_id(reporter_id)
      `)
      .eq('id', idCheck.value)
      .maybeSingle();

    if (fetchError) {
      logServerError('lost-found:matches:PATCH:fetch', requestId, fetchError);
      return apiError('DATABASE_ERROR', 'Failed to verify match record.', requestId, 500, null, rl.headers);
    }

    if (!existingMatch) {
      return apiError('NOT_FOUND', 'Match record not found.', requestId, 404, null, rl.headers);
    }

    const rawLost = (existingMatch as { lost_post?: MatchPostOwner | MatchPostOwner[] | null }).lost_post;
    const rawFound = (existingMatch as { found_post?: MatchPostOwner | MatchPostOwner[] | null }).found_post;
    const lostPost = Array.isArray(rawLost) ? rawLost[0] : rawLost;
    const foundPost = Array.isArray(rawFound) ? rawFound[0] : rawFound;

    if (lostPost?.reporter_id !== user.id && foundPost?.reporter_id !== user.id) {
      return apiError(
        'FORBIDDEN',
        'Only an involved post reporter can confirm or reject a match.',
        requestId,
        403,
        null,
        rl.headers
      );
    }

    // AGENTS.md §17: Human verification strictly required for match confirmation
    const updates: Record<string, unknown> = {
      match_status: body.data.match_status,
      confirmed_by: user.id,
      confirmed_at: new Date().toISOString(),
    };
    if (body.data.notes !== undefined) {
      updates.notes = sanitizeInput(body.data.notes);
    }

    const { data: match, error } = await supabase
      .from('lost_found_matches')
      .update(updates)
      .eq('id', idCheck.value)
      .select()
      .single();

    if (error) {
      logServerError('lost-found:matches:PATCH', requestId, error);
      return apiError('DATABASE_ERROR', 'Failed to update match status.', requestId, 400, null, rl.headers);
    }

    // If confirmed, resolve the reporter's owned post(s)
    if (body.data.match_status === 'confirmed' && match) {
      const { error: resolveError } = await supabase
        .from('lost_found_posts')
        .update({ status: 'resolved', resolved_by: user.id, resolved_at: new Date().toISOString() })
        .in('id', [match.lost_post_id, match.found_post_id]);

      if (resolveError) {
        logServerError('lost-found:matches:PATCH:resolve', requestId, resolveError);
      }
    }

    return apiOk(match, requestId, {
      cacheControl: CACHE_PRIVATE_NO_STORE,
      headers: rl.headers,
    });
  } catch (err: unknown) {
    logServerError('lost-found:matches:PATCH', requestId, err);
    return apiError('INTERNAL_SERVER_ERROR', 'An unexpected server error occurred.', requestId, 500);
  }
}
