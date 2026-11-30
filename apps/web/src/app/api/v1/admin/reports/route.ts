import { type NextRequest } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import {
  apiError,
  apiOk,
  CACHE_PRIVATE_NO_STORE,
  createRequestId,
  enforceRateLimit,
  logServerError,
  parseLimitParam,
} from '@/lib/api/http';
import { requireStaffApi } from '@/lib/auth/guards';
import { RATE_LIMIT_PRESETS } from '@/lib/security/rate-limit';

const reportStatusFilterSchema = z.enum(['pending', 'under_review', 'resolved', 'dismissed', 'all']);

export async function GET(request: NextRequest) {
  const requestId = createRequestId();

  try {
    const supabase = await createClient();
    const auth = await requireStaffApi(supabase, requestId, ['moderator', 'admin', 'super_admin']);
    if (!auth.ok) return auth.response;

    const rl = enforceRateLimit(
      request,
      'admin.reports.get',
      RATE_LIMIT_PRESETS.read,
      requestId,
      auth.user.id
    );
    if (rl.response) return rl.response;

    const { searchParams } = new URL(request.url);
    const rawStatus = searchParams.get('status')?.trim() || 'pending';
    const parsedStatus = reportStatusFilterSchema.safeParse(rawStatus);
    if (!parsedStatus.success) {
      return apiError(
        'VALIDATION_ERROR',
        'Invalid report status filter.',
        requestId,
        400,
        undefined,
        rl.headers
      );
    }

    const limit = parseLimitParam(searchParams.get('limit'), 30, 50);

    let query = supabase
      .from('content_reports')
      .select(`
        id,
        reporter_id,
        reason,
        details,
        post_id,
        comment_id,
        profile_id,
        listing_id,
        rescue_case_id,
        lost_found_post_id,
        report_status,
        reviewed_by,
        reviewed_at,
        created_at,
        reporter:profiles!reporter_id(id, username, display_name)
      `)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (parsedStatus.data !== 'all') {
      query = query.eq('report_status', parsedStatus.data);
    }

    const { data: reports, error } = await query;

    if (error) {
      logServerError('admin.reports.get', requestId, error);
      return apiError(
        'DATABASE_ERROR',
        'Failed to load content reports.',
        requestId,
        500,
        undefined,
        rl.headers
      );
    }

    return apiOk(reports ?? [], requestId, {
      cacheControl: CACHE_PRIVATE_NO_STORE,
      headers: rl.headers,
    });
  } catch (err: unknown) {
    logServerError('admin.reports.get', requestId, err);
    return apiError('INTERNAL_ERROR', 'An unexpected error occurred.', requestId, 500);
  }
}
