import { type NextRequest } from 'next/server';
import { updateRescueCaseSchema } from '@kinnipaw/contracts';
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

// Explicit safe columns: NEVER select PostGIS `location` (AGENTS.md §6 & §16)
const SAFE_RESCUE_CASE_COLUMNS =
  'id, reported_by, organization_id, species_id, description, location_area_label, case_status, urgency, is_wildlife, media_paths, created_at, updated_at';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const requestId = createRequestId();

  try {
    const { id } = await params;
    const idCheck = parseUuidParam(id, 'rescue case ID', requestId);
    if (!idCheck.ok) return idCheck.response;

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return apiError('UNAUTHENTICATED', 'Authentication required to view rescue cases.', requestId, 401);
    }

    const rl = enforceRateLimit(request, 'rescue:get', RATE_LIMIT_PRESETS.read, requestId, user.id);
    if (rl.response) return rl.response;

    const [caseRes, eventsRes] = await Promise.all([
      supabase
        .from('rescue_cases')
        .select(`
          ${SAFE_RESCUE_CASE_COLUMNS},
          reporter:profiles!rescue_cases_reported_by_fkey(id, username, display_name, avatar_path),
          species:species(id, common_name, is_domestic),
          assignments:rescue_assignments(
            id,
            assignment_status,
            assigned_at,
            notes,
            assigned_to_profile:profiles!rescue_assignments_assigned_to_fkey(id, username, display_name, avatar_path)
          )
        `)
        .eq('id', idCheck.value)
        .maybeSingle(),
      supabase
        .from('rescue_status_events')
        .select(
          'id, rescue_case_id, from_status, to_status, changed_by, notes, changed_at, changed_by_profile:profiles!rescue_status_events_changed_by_fkey(display_name)'
        )
        .eq('rescue_case_id', idCheck.value)
        .order('changed_at', { ascending: true })
        .limit(100),
    ]);

    if (caseRes.error) {
      logServerError('rescue:id:GET', requestId, caseRes.error);
      return apiError('DATABASE_ERROR', 'Failed to load rescue case.', requestId, 500, null, rl.headers);
    }

    if (!caseRes.data) {
      return apiError('NOT_FOUND', 'Rescue case not found.', requestId, 404, null, rl.headers);
    }

    if (eventsRes.error) {
      logServerError('rescue:id:GET:events', requestId, eventsRes.error);
    }

    return apiOk(
      { ...caseRes.data, events: eventsRes.data ?? [] },
      requestId,
      {
        cacheControl: CACHE_PRIVATE_NO_STORE,
        headers: rl.headers,
      }
    );
  } catch (err: unknown) {
    logServerError('rescue:id:GET', requestId, err);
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
    const idCheck = parseUuidParam(id, 'rescue case ID', requestId);
    if (!idCheck.ok) return idCheck.response;

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return apiError('UNAUTHENTICATED', 'Authentication required.', requestId, 401);
    }

    const rl = enforceRateLimit(request, 'rescue:update', RATE_LIMIT_PRESETS.mutation, requestId, user.id);
    if (rl.response) return rl.response;

    const body = await parseJsonBody(request, updateRescueCaseSchema, requestId);
    if (!body.ok) return body.response;

    const [caseRes, assignRes] = await Promise.all([
      supabase
        .from('rescue_cases')
        .select('id, reported_by, case_status')
        .eq('id', idCheck.value)
        .maybeSingle(),
      supabase
        .from('rescue_assignments')
        .select('id')
        .eq('rescue_case_id', idCheck.value)
        .eq('assigned_to', user.id)
        .eq('assignment_status', 'active')
        .maybeSingle(),
    ]);

    if (caseRes.error || assignRes.error) {
      logServerError('rescue:id:PATCH:fetch', requestId, caseRes.error ?? assignRes.error);
      return apiError('DATABASE_ERROR', 'Failed to verify rescue case permissions.', requestId, 500, null, rl.headers);
    }

    const currentCase = caseRes.data;
    if (!currentCase) {
      return apiError('NOT_FOUND', 'Rescue case not found.', requestId, 404, null, rl.headers);
    }

    if (currentCase.reported_by !== user.id && !assignRes.data) {
      return apiError(
        'FORBIDDEN',
        'Only the reporter or an assigned responder can update this rescue case.',
        requestId,
        403,
        null,
        rl.headers
      );
    }

    const updates: Record<string, unknown> = {};
    if (body.data.case_status !== undefined) {
      updates.case_status = body.data.case_status;
    }
    if (body.data.urgency !== undefined) {
      updates.urgency = body.data.urgency;
    }

    if (Object.keys(updates).length === 0) {
      return apiError('VALIDATION_ERROR', 'No valid fields provided to update.', requestId, 422, null, rl.headers);
    }

    const { data: updatedCase, error: updateError } = await supabase
      .from('rescue_cases')
      .update(updates)
      .eq('id', idCheck.value)
      .select(SAFE_RESCUE_CASE_COLUMNS)
      .single();

    if (updateError) {
      logServerError('rescue:id:PATCH:update', requestId, updateError);
      return apiError('DATABASE_ERROR', 'Failed to update rescue case.', requestId, 400, null, rl.headers);
    }

    // Avoid duplicating status history rows when trigger trg_rescue_status_events handles status transitions
    if (body.data.notes) {
      const sanitizedNotes = sanitizeInput(body.data.notes);
      const statusChanged =
        body.data.case_status !== undefined && body.data.case_status !== currentCase.case_status;

      if (statusChanged) {
        const { data: latestEvent } = await supabase
          .from('rescue_status_events')
          .select('id')
          .eq('rescue_case_id', idCheck.value)
          .order('changed_at', { ascending: false })
          .limit(1)
          .maybeSingle();

        if (latestEvent) {
          const { error: noteError } = await supabase
            .from('rescue_status_events')
            .update({ notes: sanitizedNotes })
            .eq('id', latestEvent.id);

          if (noteError) {
            logServerError('rescue:id:PATCH:notes', requestId, noteError);
          }
        }
      } else {
        const { error: eventError } = await supabase.from('rescue_status_events').insert({
          rescue_case_id: idCheck.value,
          from_status: currentCase.case_status,
          to_status: currentCase.case_status,
          changed_by: user.id,
          notes: sanitizedNotes,
        });

        if (eventError) {
          logServerError('rescue:id:PATCH:event', requestId, eventError);
        }
      }
    }

    return apiOk(updatedCase, requestId, {
      cacheControl: CACHE_PRIVATE_NO_STORE,
      headers: rl.headers,
    });
  } catch (err: unknown) {
    logServerError('rescue:id:PATCH', requestId, err);
    return apiError('INTERNAL_SERVER_ERROR', 'An unexpected server error occurred.', requestId, 500);
  }
}
