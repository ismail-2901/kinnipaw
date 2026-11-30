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
  parseLimitParam,
} from '@/lib/api/http';
import { RATE_LIMIT_PRESETS } from '@/lib/security/rate-limit';

const unreadFilterSchema = z.enum(['true', 'false']);

const markNotificationsReadSchema = z
  .object({
    mark_all: z.boolean().optional(),
    notification_ids: z.array(z.string().uuid()).min(1).max(100).optional(),
  })
  .refine(
    (data) =>
      data.mark_all !== false ||
      (data.notification_ids !== undefined && data.notification_ids.length > 0),
    {
      message: 'Specify mark_all: true or provide notification_ids.',
    }
  );

export async function GET(request: NextRequest) {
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
      'notifications.get',
      RATE_LIMIT_PRESETS.read,
      requestId,
      user.id
    );
    if (rl.response) return rl.response;

    const { searchParams } = new URL(request.url);
    const rawUnread = searchParams.get('unread');
    let unreadOnly = false;
    if (rawUnread !== null) {
      const parsedUnread = unreadFilterSchema.safeParse(rawUnread);
      if (!parsedUnread.success) {
        return apiError(
          'VALIDATION_ERROR',
          'Invalid unread query parameter.',
          requestId,
          400,
          undefined,
          rl.headers
        );
      }
      unreadOnly = parsedUnread.data === 'true';
    }

    const limit = parseLimitParam(searchParams.get('limit'), 50, 50);

    let query = supabase
      .from('notifications')
      .select('id, recipient_id, notification_type, payload, is_read, created_at')
      .eq('recipient_id', user.id)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (unreadOnly) {
      query = query.eq('is_read', false);
    }

    const { data: notifications, error } = await query;

    if (error) {
      logServerError('notifications.get', requestId, error);
      return apiError(
        'DATABASE_ERROR',
        'Failed to load notifications.',
        requestId,
        500,
        undefined,
        rl.headers
      );
    }

    return apiOk(notifications ?? [], requestId, {
      cacheControl: CACHE_PRIVATE_NO_STORE,
      headers: rl.headers,
    });
  } catch (err: unknown) {
    logServerError('notifications.get', requestId, err);
    return apiError('INTERNAL_ERROR', 'An unexpected error occurred.', requestId, 500);
  }
}

export async function PATCH(request: NextRequest) {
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
      'notifications.patch',
      RATE_LIMIT_PRESETS.mutation,
      requestId,
      user.id
    );
    if (rl.response) return rl.response;

    const parsed = await parseJsonBody(request, markNotificationsReadSchema, requestId);
    if (!parsed.ok) return parsed.response;

    const targetIds = parsed.data.notification_ids;
    const markAll = parsed.data.mark_all === true || !targetIds;

    let query = supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('recipient_id', user.id)
      .eq('is_read', false);

    if (!markAll && targetIds) {
      query = query.in('id', targetIds);
    }

    const { error } = await query;

    if (error) {
      logServerError('notifications.patch', requestId, error);
      return apiError(
        'DATABASE_ERROR',
        'Failed to update notifications.',
        requestId,
        500,
        undefined,
        rl.headers
      );
    }

    return apiOk(
      markAll
        ? { marked_all_read: true }
        : { marked_all_read: false, marked_ids: targetIds ?? [] },
      requestId,
      {
        cacheControl: CACHE_PRIVATE_NO_STORE,
        headers: rl.headers,
      }
    );
  } catch (err: unknown) {
    logServerError('notifications.patch', requestId, err);
    return apiError('INTERNAL_ERROR', 'An unexpected error occurred.', requestId, 500);
  }
}
