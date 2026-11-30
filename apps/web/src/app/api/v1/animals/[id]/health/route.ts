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

const createHealthRecordSchema = z.object({
  record_type: z.enum(['checkup', 'surgery', 'diagnosis', 'test', 'other']),
  title: z.string().min(1).max(100),
  occurred_at: z.string().min(1).max(40),
  notes: z.string().max(2000).nullable().optional(),
  provider_name: z.string().max(100).nullable().optional(),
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

    const rl = enforceRateLimit(request, 'animals:health:list', RATE_LIMIT_PRESETS.read, requestId, user.id);
    if (rl.response) return rl.response;

    // Health records are strictly owner-only (AGENTS.md §6 & §16)
    const { data: animal, error: animalError } = await supabase
      .from('animals')
      .select('owner_id')
      .eq('id', idCheck.value)
      .maybeSingle();

    if (animalError) {
      logServerError('animals:health:GET:owner', requestId, animalError);
      return apiError('DATABASE_ERROR', 'Failed to verify animal access.', requestId, 500, null, rl.headers);
    }

    if (!animal || animal.owner_id !== user.id) {
      return apiError(
        'FORBIDDEN',
        'Access to animal health records is restricted to the owner.',
        requestId,
        403,
        null,
        rl.headers
      );
    }

    const { searchParams } = new URL(request.url);
    const limit = parseLimitParam(searchParams.get('limit'), 50, 100);

    const [healthRes, vaxRes, medsRes] = await Promise.all([
      supabase
        .from('animal_health_records')
        .select('*')
        .eq('animal_id', idCheck.value)
        .order('occurred_at', { ascending: false })
        .limit(limit),
      supabase
        .from('vaccinations')
        .select('*')
        .eq('animal_id', idCheck.value)
        .order('administered_date', { ascending: false })
        .limit(limit),
      supabase
        .from('medications')
        .select('*')
        .eq('animal_id', idCheck.value)
        .order('created_at', { ascending: false })
        .limit(limit),
    ]);

    if (healthRes.error || vaxRes.error || medsRes.error) {
      logServerError('animals:health:GET', requestId, healthRes.error ?? vaxRes.error ?? medsRes.error);
      return apiError('DATABASE_ERROR', 'Failed to load animal health records.', requestId, 500, null, rl.headers);
    }

    return apiOk(
      {
        records: healthRes.data ?? [],
        vaccinations: vaxRes.data ?? [],
        medications: medsRes.data ?? [],
      },
      requestId,
      {
        cacheControl: CACHE_PRIVATE_NO_STORE,
        headers: rl.headers,
      }
    );
  } catch (err: unknown) {
    logServerError('animals:health:GET', requestId, err);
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

    const rl = enforceRateLimit(request, 'animals:health:create', RATE_LIMIT_PRESETS.mutation, requestId, user.id);
    if (rl.response) return rl.response;

    const body = await parseJsonBody(request, createHealthRecordSchema, requestId);
    if (!body.ok) return body.response;

    if (Number.isNaN(Date.parse(body.data.occurred_at))) {
      return apiError('VALIDATION_ERROR', 'Invalid occurred_at date format.', requestId, 422, null, rl.headers);
    }

    const { data: animal, error: animalError } = await supabase
      .from('animals')
      .select('owner_id')
      .eq('id', idCheck.value)
      .maybeSingle();

    if (animalError) {
      logServerError('animals:health:POST:owner', requestId, animalError);
      return apiError('DATABASE_ERROR', 'Failed to verify animal access.', requestId, 500, null, rl.headers);
    }

    if (!animal || animal.owner_id !== user.id) {
      return apiError('FORBIDDEN', 'Only the owner can add health records.', requestId, 403, null, rl.headers);
    }

    const recordPayload = {
      animal_id: idCheck.value,
      recorded_by: user.id,
      record_type: body.data.record_type,
      title: sanitizeInput(body.data.title),
      occurred_at: body.data.occurred_at,
      notes: body.data.notes ? sanitizeInput(body.data.notes) : null,
      provider_name: body.data.provider_name ? sanitizeInput(body.data.provider_name) : null,
      visibility: 'private' as const,
    };

    const { data: created, error } = await supabase
      .from('animal_health_records')
      .insert(recordPayload)
      .select()
      .single();

    if (error) {
      logServerError('animals:health:POST', requestId, error);
      return apiError('DATABASE_ERROR', 'Failed to create health record.', requestId, 400, null, rl.headers);
    }

    return apiCreated(created, requestId, rl.headers);
  } catch (err: unknown) {
    logServerError('animals:health:POST', requestId, err);
    return apiError('INTERNAL_SERVER_ERROR', 'An unexpected server error occurred.', requestId, 500);
  }
}
