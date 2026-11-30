import { type NextRequest } from 'next/server';
import { z } from 'zod';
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
} from '@/lib/api/http';
import { RATE_LIMIT_PRESETS } from '@/lib/security/rate-limit';

const updateProfileSchema = z
  .object({
    display_name: z.string().trim().min(2).max(50).optional(),
    bio: z.string().max(300).nullable().optional(),
    city: z.string().max(50).nullable().optional(),
    area_label: z.string().max(50).nullable().optional(),
    preferred_locale: z.enum(['en', 'bn']).optional(),
  })
  .refine(
    (data) =>
      data.display_name !== undefined ||
      data.bio !== undefined ||
      data.city !== undefined ||
      data.area_label !== undefined ||
      data.preferred_locale !== undefined,
    {
      message: 'At least one profile field must be provided.',
    }
  );

const PROFILE_COLUMNS =
  'id, username, display_name, avatar_path, bio, preferred_locale, city, area_label, account_status, created_at, updated_at';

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
      'profiles.get',
      RATE_LIMIT_PRESETS.read,
      requestId,
      user.id
    );
    if (rl.response) return rl.response;

    const { data: profile, error } = await supabase
      .from('profiles')
      .select(PROFILE_COLUMNS)
      .eq('id', user.id)
      .maybeSingle();

    if (error) {
      logServerError('profiles.get', requestId, error);
      return apiError(
        'DATABASE_ERROR',
        'Failed to load profile.',
        requestId,
        500,
        undefined,
        rl.headers
      );
    }

    if (!profile) {
      return apiError('NOT_FOUND', 'Profile not found.', requestId, 404, undefined, rl.headers);
    }

    return apiOk(profile, requestId, {
      cacheControl: CACHE_PRIVATE_NO_STORE,
      headers: rl.headers,
    });
  } catch (err: unknown) {
    logServerError('profiles.get', requestId, err);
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
      'profiles.patch',
      RATE_LIMIT_PRESETS.mutation,
      requestId,
      user.id
    );
    if (rl.response) return rl.response;

    const parsed = await parseJsonBody(request, updateProfileSchema, requestId);
    if (!parsed.ok) return parsed.response;

    const updatePayload: Record<string, string | null> = {};

    if (parsed.data.display_name !== undefined) {
      const sanitizedName = sanitizeInput(parsed.data.display_name);
      if (sanitizedName.length < 2) {
        return apiError(
          'VALIDATION_ERROR',
          'Display name must contain at least 2 valid characters.',
          requestId,
          422,
          undefined,
          rl.headers
        );
      }
      updatePayload.display_name = sanitizedName;
    }

    if (parsed.data.bio !== undefined) {
      updatePayload.bio = parsed.data.bio === null ? null : sanitizeInput(parsed.data.bio) || null;
    }

    if (parsed.data.city !== undefined) {
      updatePayload.city =
        parsed.data.city === null ? null : sanitizeInput(parsed.data.city) || null;
    }

    if (parsed.data.area_label !== undefined) {
      updatePayload.area_label =
        parsed.data.area_label === null ? null : sanitizeInput(parsed.data.area_label) || null;
    }

    if (parsed.data.preferred_locale !== undefined) {
      updatePayload.preferred_locale = parsed.data.preferred_locale;
    }

    if (Object.keys(updatePayload).length === 0) {
      return apiError(
        'VALIDATION_ERROR',
        'At least one profile field must be provided.',
        requestId,
        422,
        undefined,
        rl.headers
      );
    }

    const { data: updated, error } = await supabase
      .from('profiles')
      .update(updatePayload)
      .eq('id', user.id)
      .select(PROFILE_COLUMNS)
      .maybeSingle();

    if (error) {
      logServerError('profiles.patch', requestId, error);
      return apiError(
        'DATABASE_ERROR',
        'Failed to update profile.',
        requestId,
        500,
        undefined,
        rl.headers
      );
    }

    if (!updated) {
      return apiError('NOT_FOUND', 'Profile not found.', requestId, 404, undefined, rl.headers);
    }

    return apiOk(updated, requestId, {
      cacheControl: CACHE_PRIVATE_NO_STORE,
      headers: rl.headers,
    });
  } catch (err: unknown) {
    logServerError('profiles.patch', requestId, err);
    return apiError('INTERNAL_ERROR', 'An unexpected error occurred.', requestId, 500);
  }
}
