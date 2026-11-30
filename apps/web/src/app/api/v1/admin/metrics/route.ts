import { type NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import {
  apiError,
  apiOk,
  CACHE_PRIVATE_NO_STORE,
  createRequestId,
  enforceRateLimit,
  logServerError,
} from '@/lib/api/http';
import { requireStaffApi } from '@/lib/auth/guards';
import { RATE_LIMIT_PRESETS } from '@/lib/security/rate-limit';

export async function GET(request: NextRequest) {
  const requestId = createRequestId();

  try {
    const supabase = await createClient();
    const auth = await requireStaffApi(supabase, requestId, ['moderator', 'admin', 'super_admin']);
    if (!auth.ok) return auth.response;

    const rl = enforceRateLimit(
      request,
      'admin.metrics.get',
      RATE_LIMIT_PRESETS.read,
      requestId,
      auth.user.id
    );
    if (rl.response) return rl.response;

    const [
      usersRes,
      animalsRes,
      adoptionsRes,
      rescuesRes,
      lostPostsRes,
      reportsRes,
    ] = await Promise.all([
      supabase.from('profiles').select('id', { count: 'exact', head: true }),
      supabase.from('animals').select('id', { count: 'exact', head: true }),
      supabase
        .from('adoption_listings')
        .select('id', { count: 'exact', head: true })
        .eq('listing_status', 'active'),
      supabase
        .from('rescue_cases')
        .select('id', { count: 'exact', head: true })
        .eq('case_status', 'open'),
      supabase
        .from('lost_found_posts')
        .select('id', { count: 'exact', head: true })
        .eq('status', 'active'),
      supabase
        .from('content_reports')
        .select('id', { count: 'exact', head: true })
        .eq('report_status', 'pending'),
    ]);

    const queryError =
      usersRes.error ||
      animalsRes.error ||
      adoptionsRes.error ||
      rescuesRes.error ||
      lostPostsRes.error ||
      reportsRes.error;

    if (queryError) {
      logServerError('admin.metrics.get', requestId, queryError);
      return apiError(
        'DATABASE_ERROR',
        'Failed to load platform metrics.',
        requestId,
        500,
        undefined,
        rl.headers
      );
    }

    const metrics = {
      total_users: usersRes.count ?? 0,
      total_animals: animalsRes.count ?? 0,
      active_adoptions: adoptionsRes.count ?? 0,
      active_rescues: rescuesRes.count ?? 0,
      active_lost_posts: lostPostsRes.count ?? 0,
      pending_reports: reportsRes.count ?? 0,
    };

    return apiOk(metrics, requestId, {
      cacheControl: CACHE_PRIVATE_NO_STORE,
      headers: rl.headers,
    });
  } catch (err: unknown) {
    logServerError('admin.metrics.get', requestId, err);
    return apiError('INTERNAL_ERROR', 'An unexpected error occurred.', requestId, 500);
  }
}
