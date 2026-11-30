import { type NextRequest } from 'next/server';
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

export async function GET(request: NextRequest) {
  const requestId = createRequestId();

  try {
    const supabase = await createClient();
    const auth = await requireStaffApi(supabase, requestId, ['admin', 'super_admin']);
    if (!auth.ok) return auth.response;

    const rl = enforceRateLimit(
      request,
      'admin.audit-logs.get',
      RATE_LIMIT_PRESETS.read,
      requestId,
      auth.user.id
    );
    if (rl.response) return rl.response;

    const { searchParams } = new URL(request.url);
    const limit = parseLimitParam(searchParams.get('limit'), 30, 50);

    const { data: logs, error } = await supabase
      .from('audit_logs')
      .select(`
        id,
        actor_id,
        action,
        subject_type,
        subject_id,
        payload,
        created_at,
        actor:profiles!actor_id(id, username, display_name)
      `)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) {
      logServerError('admin.audit-logs.get', requestId, error);
      return apiError(
        'DATABASE_ERROR',
        'Failed to load audit logs.',
        requestId,
        500,
        undefined,
        rl.headers
      );
    }

    return apiOk(logs ?? [], requestId, {
      cacheControl: CACHE_PRIVATE_NO_STORE,
      headers: rl.headers,
    });
  } catch (err: unknown) {
    logServerError('admin.audit-logs.get', requestId, err);
    return apiError('INTERNAL_ERROR', 'An unexpected error occurred.', requestId, 500);
  }
}
