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
  parseJsonBody,
} from '@/lib/api/http';
import { RATE_LIMIT_PRESETS } from '@/lib/security/rate-limit';

const deleteAccountSchema = z
  .object({
    confirm: z.boolean().optional(),
    confirm_text: z.string().optional(),
  })
  .refine((data) => data.confirm === true || data.confirm_text === 'DELETE', {
    message:
      'Account deletion requires explicit confirmation ({ confirm: true } or { confirm_text: "DELETE" }).',
  });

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
        'Authentication required to delete account.',
        requestId,
        401
      );
    }

    const rl = enforceRateLimit(
      request,
      'auth.delete-account.post',
      RATE_LIMIT_PRESETS.auth,
      requestId,
      user.id
    );
    if (rl.response) return rl.response;

    const parsed = await parseJsonBody(request, deleteAccountSchema, requestId);
    if (!parsed.ok) return parsed.response;

    const requestedAt = new Date().toISOString();

    // 1. Deactivate and anonymize user profile using canonical columns
    const { error: updateError } = await supabase
      .from('profiles')
      .update({
        avatar_path: null,
        bio: null,
        account_status: 'deactivated',
        display_name: 'Deactivated User',
      })
      .eq('id', user.id);

    if (updateError) {
      logServerError('auth.delete-account.profile', requestId, updateError);
      return apiError(
        'DATABASE_ERROR',
        'Failed to deactivate account.',
        requestId,
        500,
        undefined,
        rl.headers
      );
    }

    // 2. Remove registered push notification device tokens
    const { error: tokenError } = await supabase
      .from('device_tokens')
      .delete()
      .eq('user_id', user.id);

    if (tokenError) {
      logServerError('auth.delete-account.device-tokens', requestId, tokenError);
    }

    // 3. Record canonical immutable audit log entry
    const { error: auditError } = await supabase.from('audit_logs').insert({
      actor_id: user.id,
      action: 'account.deactivated',
      subject_type: 'profile',
      subject_id: user.id,
      payload: {
        requested_at: requestedAt,
      },
    });

    if (auditError) {
      logServerError('auth.delete-account.audit', requestId, auditError);
    }

    // 4. Best-effort session sign-out
    try {
      await supabase.auth.signOut();
    } catch (signOutErr) {
      logServerError('auth.delete-account.signout', requestId, signOutErr);
    }

    return apiOk(
      {
        deleted: true,
        message: 'Account deletion and data anonymization completed.',
      },
      requestId,
      {
        cacheControl: CACHE_PRIVATE_NO_STORE,
        headers: rl.headers,
      }
    );
  } catch (err: unknown) {
    logServerError('auth.delete-account.post', requestId, err);
    return apiError('INTERNAL_ERROR', 'Failed to delete account.', requestId, 500);
  }
}
