import { type NextRequest } from 'next/server';
import { createLostFoundPostSchema } from '@kinnipaw/contracts';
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

// Explicit safe columns: NEVER select PostGIS `last_seen_location` (AGENTS.md §6 & §16)
const SAFE_LOST_FOUND_COLUMNS =
  'id, reporter_id, animal_id, report_type, species_id, description, last_seen_area_label, incident_date, status, resolved_by, resolved_at, media_paths, created_at, updated_at';

const VALID_STATUSES = new Set(['active', 'resolved', 'expired']);

export async function GET(request: NextRequest) {
  const requestId = createRequestId();

  try {
    const rl = enforceRateLimit(request, 'lost-found:list', RATE_LIMIT_PRESETS.search, requestId);
    if (rl.response) return rl.response;

    const { searchParams } = new URL(request.url);
    const limit = parseLimitParam(searchParams.get('limit'), 20, 50);
    const cursor = searchParams.get('cursor');
    const reportType = searchParams.get('type');
    const status = searchParams.get('status') || 'active';
    const area = searchParams.get('area');

    if (reportType && reportType !== 'lost' && reportType !== 'found') {
      return apiError('VALIDATION_ERROR', 'Invalid report type. Expected lost or found.', requestId, 400, null, rl.headers);
    }

    if (!VALID_STATUSES.has(status)) {
      return apiError('VALIDATION_ERROR', 'Invalid status filter.', requestId, 400, null, rl.headers);
    }

    if (cursor && Number.isNaN(Date.parse(cursor))) {
      return apiError('VALIDATION_ERROR', 'Invalid cursor format.', requestId, 400, null, rl.headers);
    }

    const supabase = await createClient();

    let query = supabase
      .from('lost_found_posts')
      .select(`
        ${SAFE_LOST_FOUND_COLUMNS},
        reporter:profiles!lost_found_posts_reporter_id_fkey(id, username, display_name, avatar_path, city, area_label),
        species:species(id, common_name, is_domestic),
        animal:animals(id, name, breed_id, sex, size_category, breeds(name))
      `)
      .eq('status', status)
      .order('created_at', { ascending: false })
      .limit(limit + 1);

    if (reportType === 'lost' || reportType === 'found') {
      query = query.eq('report_type', reportType);
    }

    if (area) {
      const escapedArea = escapeIlike(area);
      if (escapedArea.length > 0) {
        query = query.ilike('last_seen_area_label', `%${escapedArea}%`);
      }
    }

    if (cursor) {
      query = query.lt('created_at', cursor);
    }

    const { data: posts, error } = await query;

    if (error) {
      logServerError('lost-found:GET', requestId, error);
      return apiError('DATABASE_ERROR', 'Failed to load lost and found reports.', requestId, 500, null, rl.headers);
    }

    const rows = posts ?? [];
    const hasMore = rows.length > limit;
    const items = hasMore ? rows.slice(0, limit) : rows;
    const nextCursor = hasMore && items.length > 0 ? items[items.length - 1].created_at : null;

    return apiOk(items, requestId, {
      nextCursor,
      cacheControl: CACHE_PUBLIC_SHORT,
      headers: rl.headers,
    });
  } catch (err: unknown) {
    logServerError('lost-found:GET', requestId, err);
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

    const rl = enforceRateLimit(request, 'lost-found:create', RATE_LIMIT_PRESETS.mutation, requestId, user.id);
    if (rl.response) return rl.response;

    const body = await parseJsonBody(request, createLostFoundPostSchema, requestId);
    if (!body.ok) return body.response;

    if (Number.isNaN(Date.parse(body.data.incident_date))) {
      return apiError('VALIDATION_ERROR', 'Invalid incident_date format.', requestId, 422, null, rl.headers);
    }

    // Verify ownership if linking an existing animal profile
    if (body.data.animal_id) {
      const { data: animal, error: animalError } = await supabase
        .from('animals')
        .select('id, owner_id')
        .eq('id', body.data.animal_id)
        .maybeSingle();

      if (animalError) {
        logServerError('lost-found:POST:animal', requestId, animalError);
        return apiError('DATABASE_ERROR', 'Failed to verify animal ownership.', requestId, 500, null, rl.headers);
      }

      if (!animal) {
        return apiError('NOT_FOUND', 'Linked animal profile not found.', requestId, 404, null, rl.headers);
      }

      if (animal.owner_id !== user.id) {
        return apiError(
          'FORBIDDEN',
          'You can only link animals registered to your account.',
          requestId,
          403,
          null,
          rl.headers
        );
      }
    }

    const postPayload = {
      reporter_id: user.id,
      report_type: body.data.report_type,
      species_id: body.data.species_id,
      animal_id: body.data.animal_id ?? null,
      description: sanitizeInput(body.data.description),
      last_seen_area_label: sanitizeInput(body.data.last_seen_area_label),
      incident_date: body.data.incident_date,
      media_paths: body.data.media_paths ?? [],
      status: 'active' as const,
    };

    const { data: post, error } = await supabase
      .from('lost_found_posts')
      .insert(postPayload)
      .select(`
        ${SAFE_LOST_FOUND_COLUMNS},
        reporter:profiles!lost_found_posts_reporter_id_fkey(id, username, display_name, avatar_path),
        species:species(common_name)
      `)
      .single();

    if (error) {
      logServerError('lost-found:POST', requestId, error);
      return apiError('DATABASE_ERROR', 'Failed to create lost/found report.', requestId, 400, null, rl.headers);
    }

    // Rule-based deterministic matching (PB-056): single bulk insert excluding reporter's own posts
    const oppositeType = body.data.report_type === 'lost' ? 'found' : 'lost';
    const { data: candidates, error: candError } = await supabase
      .from('lost_found_posts')
      .select('id, reporter_id, last_seen_area_label')
      .eq('report_type', oppositeType)
      .eq('species_id', body.data.species_id)
      .eq('status', 'active')
      .neq('reporter_id', user.id)
      .limit(5);

    if (candError) {
      logServerError('lost-found:POST:candidates', requestId, candError);
    } else if (candidates && candidates.length > 0) {
      const matchRows = candidates.map((cand) => ({
        lost_post_id: body.data.report_type === 'lost' ? post.id : cand.id,
        found_post_id: body.data.report_type === 'found' ? post.id : cand.id,
        match_status: 'user_reported' as const,
        confidence_score: 0.65,
        notes: `Rule match: Same species and reported in ${post.last_seen_area_label ?? 'reported area'}`,
      }));

      const { error: matchError } = await supabase.from('lost_found_matches').insert(matchRows);
      if (matchError) {
        logServerError('lost-found:POST:matches', requestId, matchError);
      }
    }

    return apiCreated(post, requestId, rl.headers);
  } catch (err: unknown) {
    logServerError('lost-found:POST', requestId, err);
    return apiError('INTERNAL_SERVER_ERROR', 'An unexpected server error occurred.', requestId, 500);
  }
}
