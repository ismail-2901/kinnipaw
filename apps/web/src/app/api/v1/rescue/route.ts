import { type NextRequest } from 'next/server';
import { createRescueCaseSchema } from '@kinnipaw/contracts';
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
} from '@/lib/api/http';
import { RATE_LIMIT_PRESETS } from '@/lib/security/rate-limit';

// Explicit safe columns: NEVER select PostGIS `location` (AGENTS.md §6 & §16)
const SAFE_RESCUE_CASE_COLUMNS =
  'id, reported_by, organization_id, species_id, description, location_area_label, case_status, urgency, is_wildlife, media_paths, created_at, updated_at';

const VALID_CASE_STATUSES = new Set(['all', 'open', 'assigned', 'in_progress', 'resolved', 'closed']);
const VALID_URGENCIES = new Set(['low', 'medium', 'high', 'critical']);

export async function GET(request: NextRequest) {
  const requestId = createRequestId();

  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return apiError('UNAUTHENTICATED', 'Authentication required to view rescue cases.', requestId, 401);
    }

    const rl = enforceRateLimit(request, 'rescue:list', RATE_LIMIT_PRESETS.search, requestId, user.id);
    if (rl.response) return rl.response;

    const { searchParams } = new URL(request.url);
    const limit = parseLimitParam(searchParams.get('limit'), 20, 50);
    const cursor = searchParams.get('cursor');
    const status = searchParams.get('status') || 'open';
    const urgency = searchParams.get('urgency');

    if (!VALID_CASE_STATUSES.has(status)) {
      return apiError('VALIDATION_ERROR', 'Invalid rescue case status filter.', requestId, 400, null, rl.headers);
    }

    if (urgency && !VALID_URGENCIES.has(urgency)) {
      return apiError('VALIDATION_ERROR', 'Invalid urgency filter.', requestId, 400, null, rl.headers);
    }

    if (cursor && Number.isNaN(Date.parse(cursor))) {
      return apiError('VALIDATION_ERROR', 'Invalid cursor format.', requestId, 400, null, rl.headers);
    }

    let query = supabase
      .from('rescue_cases')
      .select(`
        ${SAFE_RESCUE_CASE_COLUMNS},
        reporter:profiles!rescue_cases_reported_by_fkey(id, username, display_name, avatar_path),
        species:species(id, common_name, is_domestic),
        assignments:rescue_assignments(
          id,
          assigned_to,
          assignment_status,
          assigned_to_profile:profiles!rescue_assignments_assigned_to_fkey(display_name)
        )
      `)
      .order('created_at', { ascending: false })
      .limit(limit + 1);

    if (status !== 'all') {
      query = query.eq('case_status', status);
    }

    if (urgency) {
      query = query.eq('urgency', urgency);
    }

    if (cursor) {
      query = query.lt('created_at', cursor);
    }

    const { data: cases, error } = await query;

    if (error) {
      logServerError('rescue:GET', requestId, error);
      return apiError('DATABASE_ERROR', 'Failed to load rescue cases.', requestId, 500, null, rl.headers);
    }

    const rows = cases ?? [];
    const hasMore = rows.length > limit;
    const items = hasMore ? rows.slice(0, limit) : rows;
    const nextCursor = hasMore && items.length > 0 ? items[items.length - 1].created_at : null;

    return apiOk(items, requestId, {
      nextCursor,
      cacheControl: CACHE_PRIVATE_NO_STORE,
      headers: rl.headers,
    });
  } catch (err: unknown) {
    logServerError('rescue:GET', requestId, err);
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
      return apiError('UNAUTHENTICATED', 'Authentication required to report rescue cases.', requestId, 401);
    }

    const rl = enforceRateLimit(request, 'rescue:create', RATE_LIMIT_PRESETS.mutation, requestId, user.id);
    if (rl.response) return rl.response;

    const body = await parseJsonBody(request, createRescueCaseSchema, requestId);
    if (!body.ok) return body.response;

    // Check species domestic status per AGENTS.md §14 (Species & Jurisdiction Safety)
    const { data: speciesRecord, error: speciesError } = await supabase
      .from('species')
      .select('id, is_domestic, common_name')
      .eq('id', body.data.species_id)
      .maybeSingle();

    if (speciesError) {
      logServerError('rescue:POST:species', requestId, speciesError);
      return apiError('DATABASE_ERROR', 'Failed to verify species classification.', requestId, 500, null, rl.headers);
    }

    if (!speciesRecord) {
      return apiError('NOT_FOUND', 'Species record not found.', requestId, 404, null, rl.headers);
    }

    // Fail-safe wildlife classification: non-domestic species or reporter wildlife flag triggers Wildlife Act 2026 protocol
    const isWildlife = speciesRecord.is_domestic !== true || body.data.is_wildlife;

    const casePayload = {
      reported_by: user.id,
      species_id: body.data.species_id,
      description: sanitizeInput(body.data.description),
      location_area_label: sanitizeInput(body.data.location_area_label),
      urgency: body.data.urgency,
      case_status: 'open' as const,
      is_wildlife: isWildlife,
      media_paths: body.data.media_paths ?? [],
    };

    const { data: rescueCase, error } = await supabase
      .from('rescue_cases')
      .insert(casePayload)
      .select(`
        ${SAFE_RESCUE_CASE_COLUMNS},
        reporter:profiles!rescue_cases_reported_by_fkey(id, username, display_name),
        species:species(common_name)
      `)
      .single();

    if (error) {
      logServerError('rescue:POST', requestId, error);
      return apiError('DATABASE_ERROR', 'Failed to create rescue case.', requestId, 400, null, rl.headers);
    }

    // Record initial status event
    const { error: eventError } = await supabase.from('rescue_status_events').insert({
      rescue_case_id: rescueCase.id,
      from_status: null,
      to_status: 'open',
      changed_by: user.id,
      notes: isWildlife
        ? 'Case opened. Flagged for authorized wildlife rescue authorities (Bangladesh Forest Dept protocol).'
        : 'Case opened by reporter.',
    });

    if (eventError) {
      logServerError('rescue:POST:event', requestId, eventError);
    }

    return apiCreated(rescueCase, requestId, rl.headers);
  } catch (err: unknown) {
    logServerError('rescue:POST', requestId, err);
    return apiError('INTERNAL_SERVER_ERROR', 'An unexpected server error occurred.', requestId, 500);
  }
}
