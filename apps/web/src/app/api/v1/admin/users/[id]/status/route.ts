import { type NextRequest } from 'next/server';
import { updateUserStatusSchema } from '@kinnipaw/contracts';
import { sanitizeInput } from '@kinnipaw/utils';
import { createClient } from '@/lib/supabase/server';
import {
  apiError,
  apiOk,
  CACHE_PRIVATE_NO_STORE,
  createRequestId,
  enforceRateLimit,
  logServerError,
  parseJsonBody,
  parseUuidParam,
} from '@/lib/api/http';
import { requireStaffApi } from '@/lib/auth/guards';
import { RATE_LIMIT_PRESETS } from '@/lib/security/rate-limit';

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const requestId = createRequestId();

  try {
    const supabase = await createClient();
    const auth = await requireStaffApi(supabase, requestId, ['admin', 'super_admin']);
    if (!auth.ok) return auth.response;

    const rl = enforceRateLimit(
      request,
      'admin.users.status.patch',
      RATE_LIMIT_PRESETS.mutation,
      requestId,
      auth.user.id
    );
    if (rl.response) return rl.response;

    const { id } = await params;
    const idParam = parseUuidParam(id, 'user id', requestId);
    if (!idParam.ok) return idParam.response;

    const parsed = await parseJsonBody(request, updateUserStatusSchema, requestId);
    if (!parsed.ok) return parsed.response;

    const sanitizedReason = sanitizeInput(parsed.data.reason);
    if (sanitizedReason.length < 3) {
      return apiError(
        'VALIDATION_ERROR',
        'A valid moderation reason of at least 3 characters is required.',
        requestId,
        422,
        undefined,
        rl.headers
      );
    }

    const { data: updatedProfile, error: updateError } = await supabase
      .from('profiles')
      .update({ account_status: parsed.data.account_status })
      .eq('id', idParam.value)
      .select('id, username, display_name, city, area_label, account_status, created_at, updated_at')
      .maybeSingle();

    if (updateError) {
      logServerError('admin.users.status.patch', requestId, updateError);
      return apiError(
        'DATABASE_ERROR',
        'Failed to update user status.',
        requestId,
        500,
        undefined,
        rl.headers
      );
    }

    if (!updatedProfile) {
      return apiError(
        'NOT_FOUND',
        'User profile not found.',
        requestId,
        404,
        undefined,
        rl.headers
      );
    }

    const { error: auditError } = await supabase.from('audit_logs').insert({
      actor_id: auth.user.id,
      action: `user.${parsed.data.account_status}`,
      subject_type: 'profile',
      subject_id: idParam.value,
      payload: {
        reason: sanitizedReason,
      },
    });

    if (auditError) {
      logServerError('admin.users.status.audit', requestId, auditError);
    }

    return apiOk(updatedProfile, requestId, {
      cacheControl: CACHE_PRIVATE_NO_STORE,
      headers: rl.headers,
    });
  } catch (err: unknown) {
    logServerError('admin.users.status.patch', requestId, err);
    return apiError('INTERNAL_ERROR', 'An unexpected error occurred.', requestId, 500);
  }
}
