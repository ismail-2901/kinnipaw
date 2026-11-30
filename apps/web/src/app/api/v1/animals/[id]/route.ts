import { type NextRequest } from 'next/server';
import { z } from 'zod';
import { sanitizeInput } from '@kinnipaw/utils';
import { createClient } from '@/lib/supabase/server';
import {
  CACHE_PRIVATE_NO_STORE,
  apiError,
  apiOk,
  createRequestId,
  enforceRateLimit,
  logServerError,
  parseJsonBody,
  parseUuidParam,
} from '@/lib/api/http';
import { RATE_LIMIT_PRESETS } from '@/lib/security/rate-limit';

const updateAnimalSchema = z.object({
  name: z.string().min(1).max(60).optional(),
  species_id: z.string().uuid().optional(),
  breed_id: z.string().uuid().nullable().optional(),
  sex: z.enum(['male', 'female', 'unknown']).optional(),
  date_of_birth: z.string().max(40).nullable().optional(),
  approximate_age_months: z.number().int().min(0).max(600).nullable().optional(),
  color_description: z.string().max(100).nullable().optional(),
  size_category: z.enum(['tiny', 'small', 'medium', 'large', 'extra_large']).nullable().optional(),
  temperament_tags: z.array(z.string().max(40)).max(20).optional(),
  bio: z.string().max(1000).nullable().optional(),
  visibility: z.enum(['public', 'private']).optional(),
  animal_status: z.enum(['active', 'lost', 'found', 'adopted', 'deceased']).optional(),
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
    } = await supabase.auth.getUser();

    const rl = enforceRateLimit(request, 'animals:get', RATE_LIMIT_PRESETS.read, requestId, user?.id);
    if (rl.response) return rl.response;

    const { data: animal, error } = await supabase
      .from('animals')
      .select('*, species(name, slug), breeds(name, slug), animal_media(*)')
      .eq('id', idCheck.value)
      .maybeSingle();

    if (error) {
      logServerError('animals:id:GET', requestId, error);
      return apiError('DATABASE_ERROR', 'Failed to load animal profile.', requestId, 500, null, rl.headers);
    }

    if (!animal) {
      return apiError('NOT_FOUND', 'Animal profile not found.', requestId, 404, null, rl.headers);
    }

    // Access control: if private, must be owner
    if (animal.visibility === 'private' && animal.owner_id !== user?.id) {
      return apiError('FORBIDDEN', 'This animal profile is private.', requestId, 403, null, rl.headers);
    }

    return apiOk(animal, requestId, {
      cacheControl: CACHE_PRIVATE_NO_STORE,
      headers: rl.headers,
    });
  } catch (err: unknown) {
    logServerError('animals:id:GET', requestId, err);
    return apiError('INTERNAL_SERVER_ERROR', 'An unexpected server error occurred.', requestId, 500);
  }
}

export async function PATCH(request: NextRequest, { params }: RouteParams) {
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

    const rl = enforceRateLimit(request, 'animals:update', RATE_LIMIT_PRESETS.mutation, requestId, user.id);
    if (rl.response) return rl.response;

    const body = await parseJsonBody(request, updateAnimalSchema, requestId);
    if (!body.ok) return body.response;

    if (body.data.date_of_birth && Number.isNaN(Date.parse(body.data.date_of_birth))) {
      return apiError('VALIDATION_ERROR', 'Invalid date_of_birth format.', requestId, 422, null, rl.headers);
    }

    // Verify ownership before modifying
    const { data: existing, error: fetchError } = await supabase
      .from('animals')
      .select('owner_id')
      .eq('id', idCheck.value)
      .maybeSingle();

    if (fetchError) {
      logServerError('animals:id:PATCH:fetch', requestId, fetchError);
      return apiError('DATABASE_ERROR', 'Failed to verify animal ownership.', requestId, 500, null, rl.headers);
    }

    if (!existing) {
      return apiError('NOT_FOUND', 'Animal profile not found.', requestId, 404, null, rl.headers);
    }

    if (existing.owner_id !== user.id) {
      return apiError('FORBIDDEN', 'Only the owner can modify this animal.', requestId, 403, null, rl.headers);
    }

    const updatePayload: Record<string, unknown> = {};
    if (body.data.name !== undefined) updatePayload.name = sanitizeInput(body.data.name);
    if (body.data.species_id !== undefined) updatePayload.species_id = body.data.species_id;
    if (body.data.breed_id !== undefined) updatePayload.breed_id = body.data.breed_id;
    if (body.data.sex !== undefined) updatePayload.sex = body.data.sex;
    if (body.data.date_of_birth !== undefined) updatePayload.date_of_birth = body.data.date_of_birth;
    if (body.data.approximate_age_months !== undefined) {
      updatePayload.approximate_age_months = body.data.approximate_age_months;
    }
    if (body.data.color_description !== undefined) {
      updatePayload.color_description = body.data.color_description ? sanitizeInput(body.data.color_description) : null;
    }
    if (body.data.size_category !== undefined) updatePayload.size_category = body.data.size_category;
    if (body.data.temperament_tags !== undefined) {
      updatePayload.temperament_tags = body.data.temperament_tags.map((tag) => sanitizeInput(tag)).filter(Boolean);
    }
    if (body.data.bio !== undefined) {
      updatePayload.bio = body.data.bio ? sanitizeInput(body.data.bio) : null;
    }
    if (body.data.visibility !== undefined) updatePayload.visibility = body.data.visibility;
    if (body.data.animal_status !== undefined) updatePayload.animal_status = body.data.animal_status;

    if (Object.keys(updatePayload).length === 0) {
      return apiError('VALIDATION_ERROR', 'No valid fields provided to update.', requestId, 422, null, rl.headers);
    }

    const { data: updated, error } = await supabase
      .from('animals')
      .update(updatePayload)
      .eq('id', idCheck.value)
      .eq('owner_id', user.id)
      .select()
      .single();

    if (error) {
      logServerError('animals:id:PATCH', requestId, error);
      return apiError('DATABASE_ERROR', 'Failed to update animal profile.', requestId, 400, null, rl.headers);
    }

    return apiOk(updated, requestId, {
      cacheControl: CACHE_PRIVATE_NO_STORE,
      headers: rl.headers,
    });
  } catch (err: unknown) {
    logServerError('animals:id:PATCH', requestId, err);
    return apiError('INTERNAL_SERVER_ERROR', 'An unexpected server error occurred.', requestId, 500);
  }
}

export async function DELETE(request: NextRequest, { params }: RouteParams) {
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

    const rl = enforceRateLimit(request, 'animals:delete', RATE_LIMIT_PRESETS.mutation, requestId, user.id);
    if (rl.response) return rl.response;

    const { data: existing, error: fetchError } = await supabase
      .from('animals')
      .select('owner_id')
      .eq('id', idCheck.value)
      .maybeSingle();

    if (fetchError) {
      logServerError('animals:id:DELETE:fetch', requestId, fetchError);
      return apiError('DATABASE_ERROR', 'Failed to verify animal ownership.', requestId, 500, null, rl.headers);
    }

    if (!existing) {
      return apiError('NOT_FOUND', 'Animal profile not found.', requestId, 404, null, rl.headers);
    }

    if (existing.owner_id !== user.id) {
      return apiError('FORBIDDEN', 'Only the owner can delete this animal.', requestId, 403, null, rl.headers);
    }

    const { error } = await supabase
      .from('animals')
      .delete()
      .eq('id', idCheck.value)
      .eq('owner_id', user.id);

    if (error) {
      logServerError('animals:id:DELETE', requestId, error);
      if (error.code === '23503') {
        return apiError(
          'CONFLICT',
          'Cannot delete an animal profile that has linked listings or records.',
          requestId,
          409,
          null,
          rl.headers
        );
      }
      return apiError('DATABASE_ERROR', 'Failed to delete animal profile.', requestId, 400, null, rl.headers);
    }

    return apiOk({ deleted: true }, requestId, {
      cacheControl: CACHE_PRIVATE_NO_STORE,
      headers: rl.headers,
    });
  } catch (err: unknown) {
    logServerError('animals:id:DELETE', requestId, err);
    return apiError('INTERNAL_SERVER_ERROR', 'An unexpected server error occurred.', requestId, 500);
  }
}
