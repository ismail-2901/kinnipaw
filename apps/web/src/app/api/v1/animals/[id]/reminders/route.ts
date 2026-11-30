import { type NextRequest } from 'next/server';
import { z } from 'zod';
import { sanitizeInput } from '@kinnipaw/utils';
import { createClient } from '@/lib/supabase/server';
import {
  CACHE_PRIVATE_NO_STORE,
  apiCreated,
  apiError,
  apiOk,
  createRequestId,
  enforceRateLimit,
  logServerError,
  parseJsonBody,
  parseLimitParam,
  parseUuidParam,
} from '@/lib/api/http';
import { RATE_LIMIT_PRESETS } from '@/lib/security/rate-limit';

const createReminderSchema = z.object({
  reminder_type: z.enum(['vaccination', 'medication', 'checkup', 'grooming', 'other']),
  title: z.string().min(1).max(100),
  due_date: z.string().min(1).max(40),
  is_recurring: z.boolean().default(false),
  recurrence_interval_days: z.number().int().min(1).max(365).nullable().optional(),
});

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(request: NextRequest, { params }: RouteParams) {
  const requestId = createRequestId();

  try {
    const { id } = await params;
    const idCheck = parseUuidParam(id, 'animal ID', requestId);
    if (!idCheck.ok) return idCheck.response;

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return apiError('UNAUTHENTICATED', 'Authentication required.', requestId, 401);
    }

    const rl = enforceRateLimit(request, 'animals:reminders:list', RATE_LIMIT_PRESETS.read, requestId, user.id);
    if (rl.response) return rl.response;

    const { data: animal, error: animalError } = await supabase
      .from('animals')
      .select('owner_id')
      .eq('id', idCheck.value)
      .maybeSingle();

    if (animalError) {
      logServerError('animals:reminders:GET:owner', requestId, animalError);
      return apiError('DATABASE_ERROR', 'Failed to verify animal access.', requestId, 500, null, rl.headers);
    }

    if (!animal || animal.owner_id !== user.id) {
      return apiError(
        'FORBIDDEN',
        'Reminders are private to the animal owner.',
        requestId,
        403,
        null,
        rl.headers
      );
    }

    const { searchParams } = new URL(request.url);
    const limit = parseLimitParam(searchParams.get('limit'), 50, 100);

    const { data, error } = await supabase
      .from('care_reminders')
      .select('*')
      .eq('animal_id', idCheck.value)
      .order('due_date', { ascending: true })
      .limit(limit);

    if (error) {
      logServerError('animals:reminders:GET', requestId, error);
      return apiError('DATABASE_ERROR', 'Failed to load care reminders.', requestId, 500, null, rl.headers);
    }

    return apiOk(data ?? [], requestId, {
      cacheControl: CACHE_PRIVATE_NO_STORE,
      headers: rl.headers,
    });
  } catch (err: unknown) {
    logServerError('animals:reminders:GET', requestId, err);
    return apiError('INTERNAL_SERVER_ERROR', 'An unexpected server error occurred.', requestId, 500);
  }
}

export async function POST(request: NextRequest, { params }: RouteParams) {
  const requestId = createRequestId();

  try {
    const { id } = await params;
    const idCheck = parseUuidParam(id, 'animal ID', requestId);
    if (!idCheck.ok) return idCheck.response;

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
      'animals:reminders:create',
      RATE_LIMIT_PRESETS.mutation,
      requestId,
      user.id
    );
    if (rl.response) return rl.response;

    const body = await parseJsonBody(request, createReminderSchema, requestId);
    if (!body.ok) return body.response;

    if (Number.isNaN(Date.parse(body.data.due_date))) {
      return apiError('VALIDATION_ERROR', 'Invalid due_date format.', requestId, 422, null, rl.headers);
    }

    const { data: animal, error: animalError } = await supabase
      .from('animals')
      .select('owner_id')
      .eq('id', idCheck.value)
      .maybeSingle();

    if (animalError) {
      logServerError('animals:reminders:POST:owner', requestId, animalError);
      return apiError('DATABASE_ERROR', 'Failed to verify animal access.', requestId, 500, null, rl.headers);
    }

    if (!animal || animal.owner_id !== user.id) {
      return apiError('FORBIDDEN', 'Only the owner can create reminders.', requestId, 403, null, rl.headers);
    }

    const reminderPayload = {
      animal_id: idCheck.value,
      created_by: user.id,
      reminder_type: body.data.reminder_type,
      title: sanitizeInput(body.data.title),
      due_date: body.data.due_date,
      is_recurring: body.data.is_recurring,
      recurrence_interval_days: body.data.is_recurring ? (body.data.recurrence_interval_days ?? null) : null,
      is_completed: false,
    };

    const { data: created, error } = await supabase
      .from('care_reminders')
      .insert(reminderPayload)
      .select()
      .single();

    if (error) {
      logServerError('animals:reminders:POST', requestId, error);
      return apiError('DATABASE_ERROR', 'Failed to create care reminder.', requestId, 400, null, rl.headers);
    }

    return apiCreated(created, requestId, rl.headers);
  } catch (err: unknown) {
    logServerError('animals:reminders:POST', requestId, err);
    return apiError('INTERNAL_SERVER_ERROR', 'An unexpected server error occurred.', requestId, 500);
  }
}
