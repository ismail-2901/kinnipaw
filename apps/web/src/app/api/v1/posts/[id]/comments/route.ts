import { type NextRequest } from 'next/server';
import { createCommentSchema } from '@kinnipaw/contracts';
import { sanitizeInput } from '@kinnipaw/utils';
import { createClient } from '@/lib/supabase/server';
import {
  CACHE_PUBLIC_SHORT,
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

const createCommentBodySchema = createCommentSchema.omit({ post_id: true });

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(request: NextRequest, { params }: RouteParams) {
  const requestId = createRequestId();

  try {
    const { id } = await params;
    const idCheck = parseUuidParam(id, 'post ID', requestId);
    if (!idCheck.ok) return idCheck.response;

    const rl = enforceRateLimit(request, 'posts:comments:list', RATE_LIMIT_PRESETS.read, requestId);
    if (rl.response) return rl.response;

    const { searchParams } = new URL(request.url);
    const limit = parseLimitParam(searchParams.get('limit'), 50, 100);

    const supabase = await createClient();

    const { data: comments, error } = await supabase
      .from('comments')
      .select(
        'id, post_id, author_id, parent_comment_id, body, is_visible, created_at, updated_at, author:profiles(id, username, display_name, avatar_path)'
      )
      .eq('post_id', idCheck.value)
      .eq('is_visible', true)
      .order('created_at', { ascending: true })
      .limit(limit);

    if (error) {
      logServerError('posts:comments:GET', requestId, error);
      return apiError('DATABASE_ERROR', 'Failed to load comments.', requestId, 500, null, rl.headers);
    }

    return apiOk(comments ?? [], requestId, {
      cacheControl: CACHE_PUBLIC_SHORT,
      headers: rl.headers,
    });
  } catch (err: unknown) {
    logServerError('posts:comments:GET', requestId, err);
    return apiError('INTERNAL_SERVER_ERROR', 'An unexpected server error occurred.', requestId, 500);
  }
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
      'posts:comments:create',
      RATE_LIMIT_PRESETS.mutation,
      requestId,
      user.id
    );
    if (rl.response) return rl.response;

    const body = await parseJsonBody(request, createCommentBodySchema, requestId);
    if (!body.ok) return body.response;

    if (body.data.parent_comment_id) {
      const { data: parentComment, error: parentError } = await supabase
        .from('comments')
        .select('id, post_id')
        .eq('id', body.data.parent_comment_id)
        .maybeSingle();

      if (parentError) {
        logServerError('posts:comments:POST:parent', requestId, parentError);
        return apiError('DATABASE_ERROR', 'Failed to verify parent comment.', requestId, 500, null, rl.headers);
      }

      if (!parentComment || parentComment.post_id !== idCheck.value) {
        return apiError('VALIDATION_ERROR', 'Invalid parent comment for this post.', requestId, 422, null, rl.headers);
      }
    }

    const commentPayload = {
      post_id: idCheck.value,
      author_id: user.id,
      parent_comment_id: body.data.parent_comment_id ?? null,
      body: sanitizeInput(body.data.body),
      is_visible: true,
    };

    const { data: comment, error } = await supabase
      .from('comments')
      .insert(commentPayload)
      .select(
        'id, post_id, author_id, parent_comment_id, body, is_visible, created_at, updated_at, author:profiles(id, username, display_name, avatar_path)'
      )
      .single();

    if (error) {
      logServerError('posts:comments:POST', requestId, error);
      if (error.code === '23503') {
        return apiError('NOT_FOUND', 'Post not found.', requestId, 404, null, rl.headers);
      }
      return apiError('DATABASE_ERROR', 'Failed to create comment.', requestId, 400, null, rl.headers);
    }

    return apiCreated(comment, requestId, rl.headers);
  } catch (err: unknown) {
    logServerError('posts:comments:POST', requestId, err);
    return apiError('INTERNAL_SERVER_ERROR', 'An unexpected server error occurred.', requestId, 500);
  }
}
