import { type NextRequest } from 'next/server';
import { createSightingSchema } from '@kinnipaw/contracts';
import { sanitizeInput } from '@kinnipaw/utils';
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
  parseUuidParam,
} from '@/lib/api/http';
import { RATE_LIMIT_PRESETS } from '@/lib/security/rate-limit';

// Explicit safe columns: NEVER select PostGIS `sighting_location` (AGENTS.md §6 & §16)
const SAFE_SIGHTING_COLUMNS =
  'id, lost_found_post_id, reported_by, sighting_area_label, sighting_date, notes, media_paths, created_at';

const createSightingBodySchema = createSightingSchema.omit({ lost_found_post_id: true });

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const requestId = createRequestId();

  try {
    const { id } = await params;
    const idCheck = parseUuidParam(id, 'lost/found post ID', requestId);
    if (!idCheck.ok) return idCheck.response;

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return apiError('UNAUTHENTICATED', 'Authentication required to view sightings.', requestId, 401);
    }

    const rl = enforceRateLimit(
      request,
      'lost-found:sightings:list',
      RATE_LIMIT_PRESETS.read,
      requestId,
      user.id
    );
    if (rl.response) return rl.response;

    const { searchParams } = new URL(request.url);
    const limit = parseLimitParam(searchParams.get('limit'), 30, 50);

    const { data: sightings, error } = await supabase
      .from('lost_found_sightings')
      .select(`${SAFE_SIGHTING_COLUMNS}, reporter:profiles(id, username, display_name, avatar_path)`)
      .eq('lost_found_post_id', idCheck.value)
      .order('sighting_date', { ascending: false })
      .limit(limit);

    if (error) {
      logServerError('lost-found:sightings:GET', requestId, error);
      return apiError('DATABASE_ERROR', 'Failed to load sightings.', requestId, 500, null, rl.headers);
    }

    return apiOk(sightings ?? [], requestId, {
      cacheControl: CACHE_PRIVATE_NO_STORE,
      headers: rl.headers,
    });
  } catch (err: unknown) {
    logServerError('lost-found:sightings:GET', requestId, err);
    return apiError('INTERNAL_SERVER_ERROR', 'An unexpected server error occurred.', requestId, 500);
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const requestId = createRequestId();

  try {
    const { id } = await params;
    const idCheck = parseUuidParam(id, 'lost/found post ID', requestId);
    if (!idCheck.ok) return idCheck.response;

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return apiError('UNAUTHENTICATED', 'Authentication required to report sightings.', requestId, 401);
    }

    const rl = enforceRateLimit(
      request,
      'lost-found:sightings:create',
      RATE_LIMIT_PRESETS.mutation,
      requestId,
      user.id
    );
    if (rl.response) return rl.response;

    const body = await parseJsonBody(request, createSightingBodySchema, requestId);
    if (!body.ok) return body.response;

    if (Number.isNaN(Date.parse(body.data.sighting_date))) {
      return apiError('VALIDATION_ERROR', 'Invalid sighting_date format.', requestId, 422, null, rl.headers);
    }

    const { data: targetPost, error: postError } = await supabase
      .from('lost_found_posts')
      .select('id, status')
      .eq('id', idCheck.value)
      .maybeSingle();

    if (postError) {
      logServerError('lost-found:sightings:POST:post', requestId, postError);
      return apiError('DATABASE_ERROR', 'Failed to verify target post.', requestId, 500, null, rl.headers);
    }

    if (!targetPost) {
      return apiError('NOT_FOUND', 'Lost/found report not found.', requestId, 404, null, rl.headers);
    }

    const sightingPayload = {
      lost_found_post_id: idCheck.value,
      reported_by: user.id,
      sighting_area_label: sanitizeInput(body.data.sighting_area_label),
      sighting_date: body.data.sighting_date,
      notes: body.data.notes ? sanitizeInput(body.data.notes) : null,
      media_paths: body.data.media_paths ?? [],
    };

    const { data: sighting, error } = await supabase
      .from('lost_found_sightings')
      .insert(sightingPayload)
      .select(`${SAFE_SIGHTING_COLUMNS}, reporter:profiles(id, username, display_name, avatar_path)`)
      .single();

    if (error) {
      logServerError('lost-found:sightings:POST', requestId, error);
      return apiError('DATABASE_ERROR', 'Failed to record sighting.', requestId, 400, null, rl.headers);
    }

    return apiCreated(sighting, requestId, rl.headers);
  } catch (err: unknown) {
    logServerError('lost-found:sightings:POST', requestId, err);
    return apiError('INTERNAL_SERVER_ERROR', 'An unexpected server error occurred.', requestId, 500);
  }
}
