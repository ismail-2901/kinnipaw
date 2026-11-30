import { type NextRequest } from 'next/server';
import { sendMessageSchema } from '@kinnipaw/contracts';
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

const IMAGE_EXTENSION_RE = /\.(jpe?g|png|webp|gif|avif|bmp|heic)$/i;
const MAX_ATTACHMENTS_PER_MESSAGE = 10;

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const requestId = createRequestId();

  try {
    const { id } = await params;
    const idCheck = parseUuidParam(id, 'conversation ID', requestId);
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
      'conversations:messages:list',
      RATE_LIMIT_PRESETS.read,
      requestId,
      user.id
    );
    if (rl.response) return rl.response;

    const { searchParams } = new URL(request.url);
    const limit = parseLimitParam(searchParams.get('limit'), 30, 50);
    const cursor = searchParams.get('cursor');

    if (cursor && Number.isNaN(Date.parse(cursor))) {
      return apiError('VALIDATION_ERROR', 'Invalid cursor format.', requestId, 400, null, rl.headers);
    }

    // Verify membership
    const { data: member, error: memberError } = await supabase
      .from('conversation_members')
      .select('id')
      .eq('conversation_id', idCheck.value)
      .eq('user_id', user.id)
      .maybeSingle();

    if (memberError) {
      logServerError('conversations:messages:GET:member', requestId, memberError);
      return apiError('DATABASE_ERROR', 'Failed to verify conversation access.', requestId, 500, null, rl.headers);
    }

    if (!member) {
      return apiError('FORBIDDEN', 'Access denied to this conversation.', requestId, 403, null, rl.headers);
    }

    let query = supabase
      .from('messages')
      .select(`
        id,
        conversation_id,
        sender_id,
        body,
        sent_at,
        is_deleted,
        sender:profiles(id, username, display_name, avatar_path),
        attachments:message_attachments(id, storage_path, media_type, file_size_bytes)
      `)
      .eq('conversation_id', idCheck.value)
      .eq('is_deleted', false)
      .order('sent_at', { ascending: true })
      .limit(limit + 1);

    if (cursor) {
      query = query.gt('sent_at', cursor);
    }

    const [messagesRes, readUpdateRes] = await Promise.all([
      query,
      supabase
        .from('conversation_members')
        .update({ last_read_at: new Date().toISOString() })
        .eq('conversation_id', idCheck.value)
        .eq('user_id', user.id),
    ]);

    if (messagesRes.error) {
      logServerError('conversations:messages:GET', requestId, messagesRes.error);
      return apiError('DATABASE_ERROR', 'Failed to load messages.', requestId, 500, null, rl.headers);
    }

    if (readUpdateRes.error) {
      logServerError('conversations:messages:GET:read_cursor', requestId, readUpdateRes.error);
    }

    const rows = messagesRes.data ?? [];
    const hasMore = rows.length > limit;
    const items = hasMore ? rows.slice(0, limit) : rows;
    const nextCursor = hasMore && items.length > 0 ? items[items.length - 1].sent_at : null;

    return apiOk(items, requestId, {
      nextCursor,
      cacheControl: CACHE_PRIVATE_NO_STORE,
      headers: rl.headers,
    });
  } catch (err: unknown) {
    logServerError('conversations:messages:GET', requestId, err);
    return apiError('INTERNAL_SERVER_ERROR', 'An unexpected server error occurred.', requestId, 500);
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const requestId = createRequestId();

  try {
    const { id } = await params;
    const idCheck = parseUuidParam(id, 'conversation ID', requestId);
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
      'conversations:messages:send',
      RATE_LIMIT_PRESETS.mutation,
      requestId,
      user.id
    );
    if (rl.response) return rl.response;

    const body = await parseJsonBody(request, sendMessageSchema, requestId);
    if (!body.ok) return body.response;

    // Verify membership
    const { data: member, error: memberError } = await supabase
      .from('conversation_members')
      .select('id')
      .eq('conversation_id', idCheck.value)
      .eq('user_id', user.id)
      .maybeSingle();

    if (memberError) {
      logServerError('conversations:messages:POST:member', requestId, memberError);
      return apiError('DATABASE_ERROR', 'Failed to verify conversation access.', requestId, 500, null, rl.headers);
    }

    if (!member) {
      return apiError('FORBIDDEN', 'Access denied to this conversation.', requestId, 403, null, rl.headers);
    }

    const { data: message, error: messageError } = await supabase
      .from('messages')
      .insert({
        conversation_id: idCheck.value,
        sender_id: user.id,
        body: sanitizeInput(body.data.body),
      })
      .select(`
        id,
        conversation_id,
        sender_id,
        body,
        sent_at,
        sender:profiles(id, username, display_name, avatar_path)
      `)
      .single();

    if (messageError || !message) {
      logServerError('conversations:messages:POST', requestId, messageError);
      return apiError('DATABASE_ERROR', 'Failed to send message.', requestId, 400, null, rl.headers);
    }

    const attachmentRows = (body.data.attachments ?? [])
      .slice(0, MAX_ATTACHMENTS_PER_MESSAGE)
      .map((rawPath) => sanitizeInput(rawPath))
      .filter((storagePath) => storagePath.length > 0)
      .map((storagePath) => ({
        message_id: message.id,
        storage_path: storagePath,
        media_type: IMAGE_EXTENSION_RE.test(storagePath) ? ('image' as const) : ('document' as const),
      }));

    const [attachmentsRes, touchRes] = await Promise.all([
      attachmentRows.length > 0
        ? supabase
            .from('message_attachments')
            .insert(attachmentRows)
            .select('id, storage_path, media_type, file_size_bytes')
        : Promise.resolve({ data: [], error: null }),
      supabase
        .from('conversations')
        .update({ updated_at: new Date().toISOString() })
        .eq('id', idCheck.value),
    ]);

    if (attachmentsRes.error) {
      logServerError('conversations:messages:POST:attachments', requestId, attachmentsRes.error);
    }

    if (touchRes.error) {
      logServerError('conversations:messages:POST:touch', requestId, touchRes.error);
    }

    return apiCreated(
      { ...message, attachments: attachmentsRes.data ?? [] },
      requestId,
      rl.headers
    );
  } catch (err: unknown) {
    logServerError('conversations:messages:POST', requestId, err);
    return apiError('INTERNAL_SERVER_ERROR', 'An unexpected server error occurred.', requestId, 500);
  }
}
