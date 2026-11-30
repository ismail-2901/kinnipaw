import { type NextRequest } from 'next/server';
import { createContentReportSchema } from '@kinnipaw/contracts';
import { validateContentReportTargets } from '@kinnipaw/domain';
import { sanitizeInput } from '@kinnipaw/utils';
import { createClient } from '@/lib/supabase/server';
import {
  apiCreated,
  apiError,
  createRequestId,
  enforceRateLimit,
  logServerError,
  parseJsonBody,
} from '@/lib/api/http';
import { RATE_LIMIT_PRESETS } from '@/lib/security/rate-limit';

export async function POST(request: NextRequest) {
  const requestId = createRequestId();

  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return apiError(
        'UNAUTHENTICATED',
        'Authentication required to report content.',
        requestId,
        401
      );
    }

    const rl = enforceRateLimit(
      request,
      'reports.post',
      RATE_LIMIT_PRESETS.report,
      requestId,
      user.id
    );
    if (rl.response) return rl.response;

    const parsed = await parseJsonBody(request, createContentReportSchema, requestId);
    if (!parsed.ok) return parsed.response;

    const targetCheck = validateContentReportTargets({
      post_id: parsed.data.post_id,
      comment_id: parsed.data.comment_id,
      profile_id: parsed.data.profile_id,
      listing_id: parsed.data.listing_id,
      rescue_case_id: parsed.data.rescue_case_id,
      lost_found_post_id: parsed.data.lost_found_post_id,
    });

    if (!targetCheck.valid) {
      return apiError(
        'VALIDATION_ERROR',
        'Exactly one target entity must be reported (ADR-023).',
        requestId,
        422,
        { targetCount: targetCheck.count },
        rl.headers
      );
    }

    const reportPayload = {
      reporter_id: user.id,
      reason: parsed.data.reason,
      details: parsed.data.details ? sanitizeInput(parsed.data.details) || null : null,
      post_id: parsed.data.post_id ?? null,
      comment_id: parsed.data.comment_id ?? null,
      profile_id: parsed.data.profile_id ?? null,
      listing_id: parsed.data.listing_id ?? null,
      rescue_case_id: parsed.data.rescue_case_id ?? null,
      lost_found_post_id: parsed.data.lost_found_post_id ?? null,
      report_status: 'pending' as const,
    };

    const { data: created, error } = await supabase
      .from('content_reports')
      .insert(reportPayload)
      .select(
        'id, reporter_id, reason, details, post_id, comment_id, profile_id, listing_id, rescue_case_id, lost_found_post_id, report_status, created_at'
      )
      .single();

    if (error) {
      if (error.code === '23503') {
        return apiError(
          'NOT_FOUND',
          'Reported content target was not found.',
          requestId,
          404,
          undefined,
          rl.headers
        );
      }
      logServerError('reports.post', requestId, error);
      return apiError(
        'DATABASE_ERROR',
        'Failed to submit content report.',
        requestId,
        500,
        undefined,
        rl.headers
      );
    }

    return apiCreated(created, requestId, rl.headers);
  } catch (err: unknown) {
    logServerError('reports.post', requestId, err);
    return apiError('INTERNAL_ERROR', 'An unexpected error occurred.', requestId, 500);
  }
}
