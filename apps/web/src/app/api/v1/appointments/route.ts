import { type NextRequest } from 'next/server';
import { createAppointmentSchema } from '@kinnipaw/contracts';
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
} from '@/lib/api/http';
import { RATE_LIMIT_PRESETS } from '@/lib/security/rate-limit';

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

    const rl = enforceRateLimit(request, 'appointments:list', RATE_LIMIT_PRESETS.read, requestId, user.id);
    if (rl.response) return rl.response;

    const { searchParams } = new URL(request.url);
    const role = searchParams.get('role') || 'client';
    const limit = parseLimitParam(searchParams.get('limit'), 30, 50);

    if (role !== 'client' && role !== 'provider') {
      return apiError('VALIDATION_ERROR', 'Invalid role parameter. Expected client or provider.', requestId, 400, null, rl.headers);
    }

    if (role === 'provider') {
      const { data: myProfiles, error: profileError } = await supabase
        .from('provider_profiles')
        .select('id')
        .eq('user_id', user.id);

      if (profileError) {
        logServerError('appointments:GET:provider_profiles', requestId, profileError);
        return apiError('DATABASE_ERROR', 'Failed to load provider appointments.', requestId, 500, null, rl.headers);
      }

      const providerIds = (myProfiles ?? []).map((p) => p.id);
      if (providerIds.length === 0) {
        return apiOk([], requestId, {
          cacheControl: CACHE_PRIVATE_NO_STORE,
          headers: rl.headers,
        });
      }

      const { data: appointments, error } = await supabase
        .from('appointments')
        .select(`
          id,
          provider_profile_id,
          animal_id,
          requested_by,
          appointment_status,
          requested_at,
          notes,
          created_at,
          updated_at,
          animal:animals(id, name, species:species(common_name)),
          client:profiles!requested_by(id, display_name, username)
        `)
        .in('provider_profile_id', providerIds)
        .order('requested_at', { ascending: false })
        .limit(limit);

      if (error) {
        logServerError('appointments:GET:provider', requestId, error);
        return apiError('DATABASE_ERROR', 'Failed to load provider appointments.', requestId, 500, null, rl.headers);
      }

      return apiOk(appointments ?? [], requestId, {
        cacheControl: CACHE_PRIVATE_NO_STORE,
        headers: rl.headers,
      });
    }

    // Default: client appointments
    const { data: appointments, error } = await supabase
      .from('appointments')
      .select(`
        id,
        provider_profile_id,
        animal_id,
        requested_by,
        appointment_status,
        requested_at,
        notes,
        created_at,
        updated_at,
        animal:animals(id, name, species:species(common_name)),
        provider:provider_profiles(id, public_name, provider_type, public_address)
      `)
      .eq('requested_by', user.id)
      .order('requested_at', { ascending: false })
      .limit(limit);

    if (error) {
      logServerError('appointments:GET:client', requestId, error);
      return apiError('DATABASE_ERROR', 'Failed to load your appointments.', requestId, 500, null, rl.headers);
    }

    return apiOk(appointments ?? [], requestId, {
      cacheControl: CACHE_PRIVATE_NO_STORE,
      headers: rl.headers,
    });
  } catch (err: unknown) {
    logServerError('appointments:GET', requestId, err);
    return apiError('INTERNAL_SERVER_ERROR', 'An unexpected server error occurred.', requestId, 500);
  }
}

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
      'appointments:create',
      RATE_LIMIT_PRESETS.mutation,
      requestId,
      user.id
    );
    if (rl.response) return rl.response;

    const body = await parseJsonBody(request, createAppointmentSchema, requestId);
    if (!body.ok) return body.response;

    if (Number.isNaN(Date.parse(body.data.requested_at))) {
      return apiError('VALIDATION_ERROR', 'Invalid requested_at date/time format.', requestId, 422, null, rl.headers);
    }

    // Verify animal ownership and target provider existence in parallel
    const [animalRes, providerRes] = await Promise.all([
      supabase
        .from('animals')
        .select('id, owner_id')
        .eq('id', body.data.animal_id)
        .maybeSingle(),
      supabase
        .from('provider_profiles')
        .select('id, user_id')
        .eq('id', body.data.provider_profile_id)
        .maybeSingle(),
    ]);

    if (animalRes.error || providerRes.error) {
      logServerError('appointments:POST:verify', requestId, animalRes.error ?? providerRes.error);
      return apiError('DATABASE_ERROR', 'Failed to verify appointment details.', requestId, 500, null, rl.headers);
    }

    if (!animalRes.data) {
      return apiError('NOT_FOUND', 'Animal profile not found.', requestId, 404, null, rl.headers);
    }

    if (animalRes.data.owner_id !== user.id) {
      return apiError(
        'FORBIDDEN',
        'You can only book appointments for animals registered to your account.',
        requestId,
        403,
        null,
        rl.headers
      );
    }

    if (!providerRes.data) {
      return apiError('NOT_FOUND', 'Provider profile not found.', requestId, 404, null, rl.headers);
    }

    const appointmentPayload = {
      provider_profile_id: body.data.provider_profile_id,
      animal_id: body.data.animal_id,
      requested_by: user.id,
      requested_at: body.data.requested_at,
      appointment_status: 'pending' as const,
      notes: body.data.notes ? sanitizeInput(body.data.notes) : null,
    };

    const { data: appointment, error } = await supabase
      .from('appointments')
      .insert(appointmentPayload)
      .select(`
        id,
        provider_profile_id,
        animal_id,
        requested_by,
        appointment_status,
        requested_at,
        notes,
        created_at,
        updated_at,
        animal:animals(name),
        provider:provider_profiles(public_name)
      `)
      .single();

    if (error) {
      logServerError('appointments:POST', requestId, error);
      return apiError('DATABASE_ERROR', 'Failed to request appointment.', requestId, 400, null, rl.headers);
    }

    return apiCreated(appointment, requestId, rl.headers);
  } catch (err: unknown) {
    logServerError('appointments:POST', requestId, err);
    return apiError('INTERNAL_SERVER_ERROR', 'An unexpected server error occurred.', requestId, 500);
  }
}
