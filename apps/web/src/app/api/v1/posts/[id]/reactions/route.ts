import { type NextRequest } from 'next/server';
import { z } from 'zod';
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
  parseUuidParam,
} from '@/lib/api/http';
import { RATE_LIMIT_PRESETS } from '@/lib/security/rate-limit';

const reactionSchema = z.object({
  reaction_type: z.enum(['like', 'love', 'support', 'celebrate']).default('like'),
});

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function POST(request: NextRequest, { params }: RouteParams) {
  const requestId = createRequestId();

  try {
    const { id } = await params;
    const idCheck = parseUuidParam(id, 'post ID', requestId);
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
      'posts:reactions:toggle',
      RATE_LIMIT_PRESETS.mutation,
      requestId,
      user.id
    );
    if (rl.response) return rl.response;

    const body = await parseJsonBody(request, reactionSchema, requestId);
    if (!body.ok) return body.response;

    // Check if user already reacted
    const { data: existing, error: fetchError } = await supabase
      .from('reactions')
      .select('id, reaction_type')
      .eq('post_id', idCheck.value)
      .eq('user_id', user.id)
      .maybeSingle();

    if (fetchError) {
      logServerError('posts:reactions:POST:fetch', requestId, fetchError);
      return apiError('DATABASE_ERROR', 'Failed to check existing reaction.', requestId, 500, null, rl.headers);
    }

    if (existing) {
      if (existing.reaction_type === body.data.reaction_type) {
        const { error: deleteError } = await supabase
          .from('reactions')
          .delete()
          .eq('id', existing.id)
          .eq('user_id', user.id);

        if (deleteError) {
          logServerError('posts:reactions:POST:delete', requestId, deleteError);
          return apiError('DATABASE_ERROR', 'Failed to remove reaction.', requestId, 400, null, rl.headers);
        }

        return apiOk(
          { action: 'removed' },
          requestId,
          { cacheControl: CACHE_PRIVATE_NO_STORE, headers: rl.headers }
        );
      }

      const { data: updated, error: updateError } = await supabase
        .from('reactions')
        .update({ reaction_type: body.data.reaction_type })
        .eq('id', existing.id)
        .eq('user_id', user.id)
        .select('id, post_id, reaction_type, created_at')
        .single();

      if (updateError) {
        logServerError('posts:reactions:POST:update', requestId, updateError);
        return apiError('DATABASE_ERROR', 'Failed to update reaction.', requestId, 400, null, rl.headers);
      }

      return apiOk(
        { action: 'updated', reaction: updated },
        requestId,
        { cacheControl: CACHE_PRIVATE_NO_STORE, headers: rl.headers }
      );
    }

    // Insert new reaction
    const { data: created, error } = await supabase
      .from('reactions')
      .insert({
        post_id: idCheck.value,
        user_id: user.id,
        reaction_type: body.data.reaction_type,
      })
      .select('id, post_id, reaction_type, created_at')
      .single();

    if (error) {
      logServerError('posts:reactions:POST:insert', requestId, error);
      if (error.code === '23503') {
        return apiError('NOT_FOUND', 'Post not found.', requestId, 404, null, rl.headers);
      }
      return apiError('DATABASE_ERROR', 'Failed to add reaction.', requestId, 400, null, rl.headers);
    }

    return apiCreated({ action: 'added', reaction: created }, requestId, rl.headers);
  } catch (err: unknown) {
    logServerError('posts:reactions:POST', requestId, err);
    return apiError('INTERNAL_SERVER_ERROR', 'An unexpected server error occurred.', requestId, 500);
  }
}
