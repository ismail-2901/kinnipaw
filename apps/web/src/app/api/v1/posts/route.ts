import { type NextRequest } from 'next/server';
import { createPostSchema } from '@kinnipaw/contracts';
import { sanitizeInput } from '@kinnipaw/utils';
import { createClient } from '@/lib/supabase/server';
import {
  CACHE_PRIVATE_NO_STORE,
  CACHE_PUBLIC_SHORT,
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

interface RawReaction {
  reaction_type: string;
  user_id: string;
}

export async function GET(request: NextRequest) {
  const requestId = createRequestId();

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const rl = enforceRateLimit(request, 'posts:list', RATE_LIMIT_PRESETS.read, requestId, user?.id);
    if (rl.response) return rl.response;

    const { searchParams } = new URL(request.url);
    const limit = parseLimitParam(searchParams.get('limit'), 20, 50);
    const cursor = searchParams.get('cursor');

    if (cursor && Number.isNaN(Date.parse(cursor))) {
      return apiError('VALIDATION_ERROR', 'Invalid cursor format.', requestId, 400, null, rl.headers);
    }

    let query = supabase
      .from('posts')
      .select(
        'id, author_id, organization_id, body, post_type, visibility, is_published, published_at, created_at, updated_at, author:profiles(id, username, display_name, avatar_path), post_media(id, storage_path, media_type, alt_text, sort_order), reactions(reaction_type, user_id)'
      )
      .eq('is_published', true)
      .eq('visibility', 'public')
      .order('created_at', { ascending: false })
      .limit(limit + 1);

    if (cursor) {
      query = query.lt('created_at', cursor);
    }

    const { data: posts, error } = await query;

    if (error) {
      logServerError('posts:GET', requestId, error);
      return apiError('DATABASE_ERROR', 'Failed to load community posts.', requestId, 500, null, rl.headers);
    }

    const rows = posts ?? [];
    const hasMore = rows.length > limit;
    const sliced = hasMore ? rows.slice(0, limit) : rows;
    const nextCursor = hasMore && sliced.length > 0 ? sliced[sliced.length - 1].created_at : null;

    // Strip raw user_id lists from public reactions; expose aggregate counts + user_reacted flag
    const items = sliced.map((post) => {
      const rawReactions = Array.isArray(post.reactions) ? (post.reactions as RawReaction[]) : [];
      const reactionCounts: Record<string, number> = {};
      let userReacted = false;
      let userReactionType: string | null = null;

      for (const reaction of rawReactions) {
        reactionCounts[reaction.reaction_type] = (reactionCounts[reaction.reaction_type] || 0) + 1;
        if (user && reaction.user_id === user.id) {
          userReacted = true;
          userReactionType = reaction.reaction_type;
        }
      }

      const { reactions: _omitReactions, ...safePost } = post;
      return {
        ...safePost,
        reaction_count: rawReactions.length,
        reaction_counts: reactionCounts,
        user_reacted: userReacted,
        user_reaction_type: userReactionType,
      };
    });

    return apiOk(items, requestId, {
      nextCursor,
      cacheControl: user ? CACHE_PRIVATE_NO_STORE : CACHE_PUBLIC_SHORT,
      headers: rl.headers,
    });
  } catch (err: unknown) {
    logServerError('posts:GET', requestId, err);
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
      return apiError('UNAUTHENTICATED', 'Authentication required to post.', requestId, 401);
    }

    const rl = enforceRateLimit(request, 'posts:create', RATE_LIMIT_PRESETS.mutation, requestId, user.id);
    if (rl.response) return rl.response;

    const body = await parseJsonBody(request, createPostSchema, requestId);
    if (!body.ok) return body.response;

    if (body.data.visibility === 'group_only' && !body.data.group_id) {
      return apiError(
        'VALIDATION_ERROR',
        'A group_id is required when posting with group_only visibility.',
        requestId,
        422,
        null,
        rl.headers
      );
    }

    // Verify group membership before creating a group-associated post
    if (body.data.group_id) {
      const { data: membership, error: memberError } = await supabase
        .from('group_members')
        .select('id')
        .eq('group_id', body.data.group_id)
        .eq('user_id', user.id)
        .maybeSingle();

      if (memberError) {
        logServerError('posts:POST:group_membership', requestId, memberError);
        return apiError('DATABASE_ERROR', 'Failed to verify group membership.', requestId, 500, null, rl.headers);
      }

      if (!membership) {
        return apiError(
          'FORBIDDEN',
          'You must be a member of this group to post in it.',
          requestId,
          403,
          null,
          rl.headers
        );
      }
    }

    const postPayload = {
      author_id: user.id,
      body: sanitizeInput(body.data.body),
      post_type: body.data.post_type,
      visibility: body.data.visibility,
      is_published: true,
      published_at: new Date().toISOString(),
    };

    const { data: post, error } = await supabase
      .from('posts')
      .insert(postPayload)
      .select(
        'id, author_id, organization_id, body, post_type, visibility, is_published, published_at, created_at, updated_at, author:profiles(id, username, display_name, avatar_path)'
      )
      .single();

    if (error) {
      logServerError('posts:POST', requestId, error);
      return apiError('DATABASE_ERROR', 'Failed to publish post.', requestId, 400, null, rl.headers);
    }

    if (body.data.group_id) {
      const { error: groupPostError } = await supabase.from('group_posts').insert({
        group_id: body.data.group_id,
        post_id: post.id,
        added_by: user.id,
      });

      if (groupPostError) {
        logServerError('posts:POST:group_link', requestId, groupPostError);
        return apiError('DATABASE_ERROR', 'Post created but failed to link to group.', requestId, 500, null, rl.headers);
      }
    }

    return apiCreated(post, requestId, rl.headers);
  } catch (err: unknown) {
    logServerError('posts:POST', requestId, err);
    return apiError('INTERNAL_SERVER_ERROR', 'An unexpected server error occurred.', requestId, 500);
  }
}
