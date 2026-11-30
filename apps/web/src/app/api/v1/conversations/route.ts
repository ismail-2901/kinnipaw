import { type NextRequest } from 'next/server';
import { createConversationSchema } from '@kinnipaw/contracts';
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

    const rl = enforceRateLimit(request, 'conversations:list', RATE_LIMIT_PRESETS.read, requestId, user.id);
    if (rl.response) return rl.response;

    const { searchParams } = new URL(request.url);
    const limit = parseLimitParam(searchParams.get('limit'), 30, 50);

    // Find conversations where user is a member
    const { data: memberRows, error: memberError } = await supabase
      .from('conversation_members')
      .select('conversation_id')
      .eq('user_id', user.id)
      .limit(200);

    if (memberError) {
      logServerError('conversations:GET:members', requestId, memberError);
      return apiError('DATABASE_ERROR', 'Failed to load conversations.', requestId, 500, null, rl.headers);
    }

    if (!memberRows || memberRows.length === 0) {
      return apiOk([], requestId, {
        cacheControl: CACHE_PRIVATE_NO_STORE,
        headers: rl.headers,
      });
    }

    const conversationIds = memberRows.map((m) => m.conversation_id);

    // Fetch only the latest single non-deleted message per conversation to avoid loading unbounded history
    const { data: conversations, error } = await supabase
      .from('conversations')
      .select(`
        id,
        conversation_type,
        title,
        created_at,
        updated_at,
        members:conversation_members(
          user_id,
          last_read_at,
          profile:profiles(id, username, display_name, avatar_path)
        ),
        messages:messages(
          id,
          body,
          sent_at,
          sender_id
        )
      `)
      .in('id', conversationIds)
      .eq('messages.is_deleted', false)
      .order('updated_at', { ascending: false })
      .order('sent_at', { referencedTable: 'messages', ascending: false })
      .limit(1, { referencedTable: 'messages' })
      .limit(limit);

    if (error) {
      logServerError('conversations:GET', requestId, error);
      return apiError('DATABASE_ERROR', 'Failed to load conversations.', requestId, 500, null, rl.headers);
    }

    return apiOk(conversations ?? [], requestId, {
      cacheControl: CACHE_PRIVATE_NO_STORE,
      headers: rl.headers,
    });
  } catch (err: unknown) {
    logServerError('conversations:GET', requestId, err);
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
      'conversations:create',
      RATE_LIMIT_PRESETS.mutation,
      requestId,
      user.id
    );
    if (rl.response) return rl.response;

    const body = await parseJsonBody(request, createConversationSchema, requestId);
    if (!body.ok) return body.response;

    const otherUserId = body.data.participant_id;
    if (otherUserId === user.id) {
      return apiError(
        'VALIDATION_ERROR',
        'Cannot start a conversation with yourself.',
        requestId,
        422,
        null,
        rl.headers
      );
    }

    // Parallelize checking recipient existence and user's existing direct conversations
    const [recipientRes, userDirectConvsRes] = await Promise.all([
      supabase.from('profiles').select('id').eq('id', otherUserId).maybeSingle(),
      supabase
        .from('conversation_members')
        .select('conversation_id, conversation:conversations!inner(id, conversation_type)')
        .eq('user_id', user.id)
        .eq('conversation.conversation_type', 'direct'),
    ]);

    if (recipientRes.error || userDirectConvsRes.error) {
      logServerError(
        'conversations:POST:lookup',
        requestId,
        recipientRes.error ?? userDirectConvsRes.error
      );
      return apiError('DATABASE_ERROR', 'Failed to prepare conversation.', requestId, 500, null, rl.headers);
    }

    if (!recipientRes.data) {
      return apiError('NOT_FOUND', 'Recipient user profile not found.', requestId, 404, null, rl.headers);
    }

    const directConvIds = (userDirectConvsRes.data ?? []).map((c) => c.conversation_id);
    if (directConvIds.length > 0) {
      // Use .limit(1) instead of .maybeSingle() so multiple rows never throw a PostgREST error
      const { data: existingMatches, error: matchError } = await supabase
        .from('conversation_members')
        .select('conversation_id')
        .eq('user_id', otherUserId)
        .in('conversation_id', directConvIds)
        .limit(1);

      if (matchError) {
        logServerError('conversations:POST:match', requestId, matchError);
        return apiError('DATABASE_ERROR', 'Failed to check existing conversations.', requestId, 500, null, rl.headers);
      }

      if (existingMatches && existingMatches.length > 0) {
        return apiOk(
          { id: existingMatches[0].conversation_id },
          requestId,
          { cacheControl: CACHE_PRIVATE_NO_STORE, headers: rl.headers }
        );
      }
    }

    // Create new direct conversation
    const { data: conv, error: convError } = await supabase
      .from('conversations')
      .insert({
        conversation_type: 'direct',
        created_by: user.id,
      })
      .select()
      .single();

    if (convError || !conv) {
      logServerError('conversations:POST:create', requestId, convError);
      return apiError('DATABASE_ERROR', 'Failed to create conversation.', requestId, 400, null, rl.headers);
    }

    // Add both members
    const { error: membersInsertError } = await supabase.from('conversation_members').insert([
      { conversation_id: conv.id, user_id: user.id },
      { conversation_id: conv.id, user_id: otherUserId },
    ]);

    if (membersInsertError) {
      logServerError('conversations:POST:members', requestId, membersInsertError);
      return apiError('DATABASE_ERROR', 'Failed to add conversation participants.', requestId, 500, null, rl.headers);
    }

    // Send initial message if provided
    if (body.data.initial_message) {
      const { error: msgError } = await supabase.from('messages').insert({
        conversation_id: conv.id,
        sender_id: user.id,
        body: sanitizeInput(body.data.initial_message),
      });

      if (msgError) {
        logServerError('conversations:POST:initial_message', requestId, msgError);
      }
    }

    return apiCreated(conv, requestId, rl.headers);
  } catch (err: unknown) {
    logServerError('conversations:POST', requestId, err);
    return apiError('INTERNAL_SERVER_ERROR', 'An unexpected server error occurred.', requestId, 500);
  }
}
