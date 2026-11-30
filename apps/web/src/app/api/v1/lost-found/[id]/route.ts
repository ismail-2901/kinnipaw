import { type NextRequest } from 'next/server';
import { updateLostFoundPostSchema } from '@kinnipaw/contracts';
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

// Explicit safe columns: NEVER select PostGIS coordinates (AGENTS.md §6 & §16)
const SAFE_LOST_FOUND_COLUMNS =
  'id, reporter_id, animal_id, report_type, species_id, description, last_seen_area_label, incident_date, status, resolved_by, resolved_at, media_paths, created_at, updated_at';

const SAFE_SIGHTING_COLUMNS =
  'id, lost_found_post_id, reported_by, sighting_area_label, sighting_date, notes, media_paths, created_at';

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
    } = await supabase.auth.getUser();

    const rl = enforceRateLimit(request, 'lost-found:get', RATE_LIMIT_PRESETS.read, requestId, user?.id);
    if (rl.response) return rl.response;

    const [postRes, sightingsRes] = await Promise.all([
      supabase
        .from('lost_found_posts')
        .select(`
          ${SAFE_LOST_FOUND_COLUMNS},
          reporter:profiles!lost_found_posts_reporter_id_fkey(id, username, display_name, avatar_path, city, area_label),
          species:species(id, common_name, is_domestic),
          animal:animals(id, name, sex, size_category, breeds(name))
        `)
        .eq('id', idCheck.value)
        .maybeSingle(),
      supabase
        .from('lost_found_sightings')
        .select(`${SAFE_SIGHTING_COLUMNS}, reporter:profiles(id, username, display_name, avatar_path)`)
        .eq('lost_found_post_id', idCheck.value)
        .order('sighting_date', { ascending: false })
        .limit(50),
    ]);

    if (postRes.error) {
      logServerError('lost-found:id:GET', requestId, postRes.error);
      return apiError('DATABASE_ERROR', 'Failed to load lost/found report.', requestId, 500, null, rl.headers);
    }

    if (!postRes.data) {
      return apiError('NOT_FOUND', 'Lost/found report not found.', requestId, 404, null, rl.headers);
    }

    if (sightingsRes.error) {
      logServerError('lost-found:id:GET:sightings', requestId, sightingsRes.error);
    }

    return apiOk(
      { ...postRes.data, sightings: sightingsRes.data ?? [] },
      requestId,
      {
        cacheControl: user ? CACHE_PRIVATE_NO_STORE : CACHE_PUBLIC_SHORT,
        headers: rl.headers,
      }
    );
  } catch (err: unknown) {
    logServerError('lost-found:id:GET', requestId, err);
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
    const idCheck = parseUuidParam(id, 'lost/found post ID', requestId);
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
      'lost-found:update',
      RATE_LIMIT_PRESETS.mutation,
      requestId,
      user.id
    );
    if (rl.response) return rl.response;

    const body = await parseJsonBody(request, updateLostFoundPostSchema, requestId);
    if (!body.ok) return body.response;

    const { data: existing, error: fetchError } = await supabase
      .from('lost_found_posts')
      .select('id, reporter_id')
      .eq('id', idCheck.value)
      .maybeSingle();

    if (fetchError) {
      logServerError('lost-found:id:PATCH:fetch', requestId, fetchError);
      return apiError('DATABASE_ERROR', 'Failed to verify report ownership.', requestId, 500, null, rl.headers);
    }

    if (!existing) {
      return apiError('NOT_FOUND', 'Lost/found report not found.', requestId, 404, null, rl.headers);
    }

    if (existing.reporter_id !== user.id) {
      return apiError('FORBIDDEN', 'Only the reporter can update this post.', requestId, 403, null, rl.headers);
    }

    const updates: Record<string, unknown> = {};
    if (body.data.status !== undefined) {
      updates.status = body.data.status;
      if (body.data.status === 'resolved') {
        updates.resolved_by = user.id;
        updates.resolved_at = new Date().toISOString();
      }
    }
    if (body.data.description !== undefined) {
      updates.description = sanitizeInput(body.data.description);
    }
    if (body.data.last_seen_area_label !== undefined) {
      updates.last_seen_area_label = sanitizeInput(body.data.last_seen_area_label);
    }

    if (Object.keys(updates).length === 0) {
      return apiError('VALIDATION_ERROR', 'No valid fields provided to update.', requestId, 422, null, rl.headers);
    }

    const { data: post, error } = await supabase
      .from('lost_found_posts')
      .update(updates)
      .eq('id', idCheck.value)
      .eq('reporter_id', user.id)
      .select(SAFE_LOST_FOUND_COLUMNS)
      .single();

    if (error) {
      logServerError('lost-found:id:PATCH', requestId, error);
      return apiError('DATABASE_ERROR', 'Failed to update lost/found report.', requestId, 400, null, rl.headers);
    }

    return apiOk(post, requestId, {
      cacheControl: CACHE_PRIVATE_NO_STORE,
      headers: rl.headers,
    });
  } catch (err: unknown) {
    logServerError('lost-found:id:PATCH', requestId, err);
    return apiError('INTERNAL_SERVER_ERROR', 'An unexpected server error occurred.', requestId, 500);
  }
}
