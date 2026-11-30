import { type NextRequest } from 'next/server';
import { createRescueAssignmentSchema } from '@kinnipaw/contracts';
import { sanitizeInput } from '@kinnipaw/utils';
import { createClient } from '@/lib/supabase/server';
import {
  apiCreated,
  apiError,
  createRequestId,
  enforceRateLimit,
  logServerError,
  parseJsonBody,
  parseUuidParam,
} from '@/lib/api/http';
import { RATE_LIMIT_PRESETS } from '@/lib/security/rate-limit';

const createRescueAssignmentBodySchema = createRescueAssignmentSchema.omit({
  rescue_case_id: true,
});

export async function POST(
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
      return apiError('UNAUTHENTICATED', 'Authentication required to volunteer.', requestId, 401);
    }

    const rl = enforceRateLimit(request, 'rescue:assign', RATE_LIMIT_PRESETS.mutation, requestId, user.id);
    if (rl.response) return rl.response;

    const body = await parseJsonBody(request, createRescueAssignmentBodySchema, requestId);
    if (!body.ok) return body.response;

    const [caseRes, existingAssignRes] = await Promise.all([
      supabase
        .from('rescue_cases')
        .select('id, case_status, is_wildlife')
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

    if (caseRes.error || existingAssignRes.error) {
      logServerError('rescue:assign:POST:precheck', requestId, caseRes.error ?? existingAssignRes.error);
      return apiError('DATABASE_ERROR', 'Failed to verify rescue case status.', requestId, 500, null, rl.headers);
    }

    const rescueCase = caseRes.data;
    if (!rescueCase) {
      return apiError('NOT_FOUND', 'Rescue case not found.', requestId, 404, null, rl.headers);
    }

    // AGENTS.md §14: Wildlife Act 2026 requires routing injured wildlife to Forest Department authorities
    if (rescueCase.is_wildlife === true) {
      return apiError(
        'FORBIDDEN',
        'Wildlife rescue cases cannot be claimed by community volunteers under the Wildlife (Conservation and Security) Act, 2026. Contact Bangladesh Forest Department authorities (Hotline: 01999000095 or 333-4).',
        requestId,
        403,
        null,
        rl.headers
      );
    }

    if (rescueCase.case_status === 'resolved' || rescueCase.case_status === 'closed') {
      return apiError(
        'CONFLICT',
        `Cannot claim assignment on a rescue case that is already ${rescueCase.case_status}.`,
        requestId,
        409,
        null,
        rl.headers
      );
    }

    if (existingAssignRes.data) {
      return apiError(
        'CONFLICT',
        'You already have an active assignment for this rescue case.',
        requestId,
        409,
        null,
        rl.headers
      );
    }

    const assignmentPayload = {
      rescue_case_id: idCheck.value,
      assigned_to: user.id,
      assigned_by: user.id,
      assignment_status: 'active' as const,
      notes: body.data.notes ? sanitizeInput(body.data.notes) : 'Volunteered to assist with rescue',
    };

    const { data: assignment, error: assignError } = await supabase
      .from('rescue_assignments')
      .insert(assignmentPayload)
      .select()
      .single();

    if (assignError) {
      logServerError('rescue:assign:POST', requestId, assignError);
      return apiError('DATABASE_ERROR', 'Failed to create rescue assignment.', requestId, 400, null, rl.headers);
    }

    // Transition open cases to assigned (DB trigger trg_rescue_status_events records the status transition)
    if (rescueCase.case_status === 'open') {
      const { error: statusError } = await supabase
        .from('rescue_cases')
        .update({ case_status: 'assigned' })
        .eq('id', idCheck.value);

      if (statusError) {
        logServerError('rescue:assign:POST:status', requestId, statusError);
      }
    } else {
      const { error: eventError } = await supabase.from('rescue_status_events').insert({
        rescue_case_id: idCheck.value,
        from_status: rescueCase.case_status,
        to_status: rescueCase.case_status,
        changed_by: user.id,
        notes: 'Additional volunteer joined rescue assignment.',
      });

      if (eventError) {
        logServerError('rescue:assign:POST:event', requestId, eventError);
      }
    }

    return apiCreated(assignment, requestId, rl.headers);
  } catch (err: unknown) {
    logServerError('rescue:assign:POST', requestId, err);
    return apiError('INTERNAL_SERVER_ERROR', 'An unexpected server error occurred.', requestId, 500);
  }
}
