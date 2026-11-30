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
} from '@/lib/api/http';
import { RATE_LIMIT_PRESETS } from '@/lib/security/rate-limit';

const createAnimalSchema = z.object({
  name: z.string().min(1, 'Name is required').max(60),
  species_id: z.string().uuid('Valid species ID required'),
  breed_id: z.string().uuid().nullable().optional(),
  sex: z.enum(['male', 'female', 'unknown']).default('unknown'),
  date_of_birth: z.string().max(40).nullable().optional(),
  approximate_age_months: z.number().int().min(0).max(600).nullable().optional(),
  color_description: z.string().max(100).nullable().optional(),
  size_category: z.enum(['tiny', 'small', 'medium', 'large', 'extra_large']).nullable().optional(),
  temperament_tags: z.array(z.string().max(40)).max(20).optional(),
  bio: z.string().max(1000).nullable().optional(),
  visibility: z.enum(['public', 'private']).default('public'),
});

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

    const rl = enforceRateLimit(request, 'animals:list', RATE_LIMIT_PRESETS.read, requestId, user.id);
    if (rl.response) return rl.response;

    const { searchParams } = new URL(request.url);
    const limit = parseLimitParam(searchParams.get('limit'), 50, 50);

    const { data, error } = await supabase
      .from('animals')
      .select('*, species(name, slug), breeds(name, slug), animal_media(*)')
      .eq('owner_id', user.id)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) {
      logServerError('animals:GET', requestId, error);
      return apiError('DATABASE_ERROR', 'Failed to load animal profiles.', requestId, 500, null, rl.headers);
    }

    return apiOk(data ?? [], requestId, {
      cacheControl: CACHE_PRIVATE_NO_STORE,
      headers: rl.headers,
    });
  } catch (err: unknown) {
    logServerError('animals:GET', requestId, err);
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

    const rl = enforceRateLimit(request, 'animals:create', RATE_LIMIT_PRESETS.mutation, requestId, user.id);
    if (rl.response) return rl.response;

    const body = await parseJsonBody(request, createAnimalSchema, requestId);
    if (!body.ok) return body.response;

    if (body.data.date_of_birth && Number.isNaN(Date.parse(body.data.date_of_birth))) {
      return apiError('VALIDATION_ERROR', 'Invalid date_of_birth format.', requestId, 422, null, rl.headers);
    }

    // Server-enforced ownership: owner_id derived strictly from authenticated session
    const animalPayload = {
      owner_id: user.id,
      name: sanitizeInput(body.data.name),
      species_id: body.data.species_id,
      breed_id: body.data.breed_id ?? null,
      sex: body.data.sex,
      date_of_birth: body.data.date_of_birth || null,
      approximate_age_months: body.data.approximate_age_months ?? null,
      color_description: body.data.color_description ? sanitizeInput(body.data.color_description) : null,
      size_category: body.data.size_category ?? null,
      temperament_tags: body.data.temperament_tags
        ? body.data.temperament_tags.map((tag) => sanitizeInput(tag)).filter(Boolean)
        : [],
      bio: body.data.bio ? sanitizeInput(body.data.bio) : null,
      visibility: body.data.visibility,
      animal_status: 'active' as const,
    };

    const { data: created, error } = await supabase
      .from('animals')
      .insert(animalPayload)
      .select()
      .single();

    if (error) {
      logServerError('animals:POST', requestId, error);
      return apiError('DATABASE_ERROR', 'Failed to create animal profile.', requestId, 400, null, rl.headers);
    }

    return apiCreated(created, requestId, rl.headers);
  } catch (err: unknown) {
    logServerError('animals:POST', requestId, err);
    return apiError('INTERNAL_SERVER_ERROR', 'An unexpected server error occurred.', requestId, 500);
  }
}
