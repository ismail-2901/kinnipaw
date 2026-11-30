import { type NextRequest } from 'next/server';
import { z } from 'zod';
import { registerDeviceTokenSchema } from '@kinnipaw/contracts';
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

const deviceTokenPayloadSchema = registerDeviceTokenSchema.extend({
  token: z.string().trim().min(10, 'Invalid device token').max(512, 'Device token too long'),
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
      return apiError('UNAUTHENTICATED', 'Authentication required.', requestId, 401);
    }

    const rl = enforceRateLimit(
      request,
      'notifications.device-tokens.post',
      RATE_LIMIT_PRESETS.mutation,
      requestId,
      user.id
    );
    if (rl.response) return rl.response;

    const parsed = await parseJsonBody(request, deviceTokenPayloadSchema, requestId);
    if (!parsed.ok) return parsed.response;

    const { data: tokenRecord, error } = await supabase
      .from('device_tokens')
      .upsert(
        {
          user_id: user.id,
          token: parsed.data.token,
          platform: parsed.data.platform,
        },
        { onConflict: 'user_id,token' }
      )
      .select('id, user_id, platform, created_at, updated_at')
      .single();

    if (error) {
      logServerError('notifications.device-tokens.post', requestId, error);
      return apiError(
        'DATABASE_ERROR',
        'Failed to register device token.',
        requestId,
        500,
        undefined,
        rl.headers
      );
    }

    return apiCreated(tokenRecord, requestId, rl.headers);
  } catch (err: unknown) {
    logServerError('notifications.device-tokens.post', requestId, err);
    return apiError('INTERNAL_ERROR', 'An unexpected error occurred.', requestId, 500);
  }
}
