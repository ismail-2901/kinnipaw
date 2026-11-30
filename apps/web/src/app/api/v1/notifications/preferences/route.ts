import { type NextRequest } from 'next/server';
import { updateNotificationPreferencesSchema } from '@kinnipaw/contracts';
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

interface NotificationPreferencesRow {
  email_notifications: boolean;
  push_notifications: boolean;
  adoption_alerts: boolean;
  rescue_alerts: boolean;
  care_reminders: boolean;
  updated_at: string | null;
}

interface NotificationPreferencesResponse extends NotificationPreferencesRow {
  user_id: string;
}

const PREFERENCE_COLUMNS =
  'email_notifications, push_notifications, adoption_alerts, rescue_alerts, care_reminders, updated_at';

const putNotificationPreferencesSchema = updateNotificationPreferencesSchema.refine(
  (data) =>
    data.email_notifications !== undefined ||
    data.push_notifications !== undefined ||
    data.adoption_alerts !== undefined ||
    data.rescue_alerts !== undefined ||
    data.care_reminders !== undefined,
  {
    message: 'At least one notification preference must be provided.',
  }
);

function formatPreferences(
  userId: string,
  row: Partial<NotificationPreferencesRow> | null
): NotificationPreferencesResponse {
  return {
    user_id: userId,
    email_notifications: row?.email_notifications ?? true,
    push_notifications: row?.push_notifications ?? true,
    adoption_alerts: row?.adoption_alerts ?? true,
    rescue_alerts: row?.rescue_alerts ?? true,
    care_reminders: row?.care_reminders ?? true,
    updated_at: row?.updated_at ?? null,
  };
}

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
      'notifications.preferences.get',
      RATE_LIMIT_PRESETS.read,
      requestId,
      user.id
    );
    if (rl.response) return rl.response;

    const { data: prefs, error } = await supabase
      .from('notification_preferences')
      .select(PREFERENCE_COLUMNS)
      .eq('user_id', user.id)
      .maybeSingle();

    if (error) {
      logServerError('notifications.preferences.get', requestId, error);
      return apiError(
        'DATABASE_ERROR',
        'Failed to load notification preferences.',
        requestId,
        500,
        undefined,
        rl.headers
      );
    }

    return apiOk(
      formatPreferences(user.id, prefs as Partial<NotificationPreferencesRow> | null),
      requestId,
      {
        cacheControl: CACHE_PRIVATE_NO_STORE,
        headers: rl.headers,
      }
    );
  } catch (err: unknown) {
    logServerError('notifications.preferences.get', requestId, err);
    return apiError('INTERNAL_ERROR', 'An unexpected error occurred.', requestId, 500);
  }
}

export async function PUT(request: NextRequest) {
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
      'notifications.preferences.put',
      RATE_LIMIT_PRESETS.mutation,
      requestId,
      user.id
    );
    if (rl.response) return rl.response;

    const parsed = await parseJsonBody(request, putNotificationPreferencesSchema, requestId);
    if (!parsed.ok) return parsed.response;

    const { data: updated, error } = await supabase
      .from('notification_preferences')
      .upsert(
        {
          user_id: user.id,
          ...parsed.data,
        },
        { onConflict: 'user_id' }
      )
      .select(PREFERENCE_COLUMNS)
      .single();

    if (error) {
      logServerError('notifications.preferences.put', requestId, error);
      return apiError(
        'DATABASE_ERROR',
        'Failed to update notification preferences.',
        requestId,
        500,
        undefined,
        rl.headers
      );
    }

    return apiOk(
      formatPreferences(user.id, updated as Partial<NotificationPreferencesRow> | null),
      requestId,
      {
        cacheControl: CACHE_PRIVATE_NO_STORE,
        headers: rl.headers,
      }
    );
  } catch (err: unknown) {
    logServerError('notifications.preferences.put', requestId, err);
    return apiError('INTERNAL_ERROR', 'An unexpected error occurred.', requestId, 500);
  }
}
