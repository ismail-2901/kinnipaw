import React from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import {
  GlassAlert,
  GlassBadge,
  GlassCard,
  GlassLinkButton,
  GlassPageContainer,
} from '@/components/ui/liquid';
import {
  ArrowLeftIcon,
  LockIcon,
  LogInIcon,
  ShieldCheckIcon,
} from '@/components/ui/icons';
import {
  ChatThreadClient,
  type ThreadMessage,
} from '@/components/features/ChatThreadClient';

interface ConversationThreadPageProps {
  params: Promise<{ id: string }>;
}

interface MemberProfile {
  id: string;
  display_name: string | null;
  username: string | null;
  avatar_path: string | null;
}

interface ConversationMemberRow {
  user_id: string;
  profile: MemberProfile | MemberProfile[] | null;
}

interface ConversationDetailRow {
  id: string;
  conversation_type: string | null;
  title: string | null;
  updated_at: string;
  members?: ConversationMemberRow[] | null;
}

function firstOf<T>(value: T | T[] | null | undefined): T | undefined {
  return Array.isArray(value) ? value[0] : value ?? undefined;
}

export default async function ConversationThreadPage({
  params,
}: ConversationThreadPageProps) {
  const { id } = await params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return (
      <GlassPageContainer size="narrow" className="space-y-6">
        <div>
          <Link href="/messages" className="liquid-pill text-xs">
            <ArrowLeftIcon size={14} />
            <span>Back to Messages</span>
          </Link>
        </div>

        <GlassCard variant="strong" padding="lg" className="text-center space-y-4">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-[20px] bg-gradient-to-br from-[#E5F0EA] to-white/90 text-[#245B45] border border-white/80 shadow-inner">
            <LockIcon size={28} />
          </div>
          <h1 className="text-xl font-extrabold text-[#17211D]">Sign in to view this conversation</h1>
          <p className="mx-auto max-w-md text-sm text-[#4E5D55] leading-relaxed">
            Private messages on KINNIPAW are protected by authentication and Row-Level Security.
            Sign in with your account to read or send messages.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <GlassLinkButton href="/sign-in" variant="primary" size="md">
              <LogInIcon size={16} />
              <span>Sign In</span>
            </GlassLinkButton>
            <GlassLinkButton href="/messages" variant="glass" size="md">
              <span>Back to Inbox</span>
            </GlassLinkButton>
          </div>
        </GlassCard>
      </GlassPageContainer>
    );
  }

  // Verify membership first to protect private conversations
  const { data: membership, error: membershipError } = await supabase
    .from('conversation_members')
    .select('id')
    .eq('conversation_id', id)
    .eq('user_id', user.id)
    .maybeSingle();

  if (membershipError || !membership) {
    return (
      <GlassPageContainer size="narrow" className="space-y-6">
        <div>
          <Link href="/messages" className="liquid-pill text-xs">
            <ArrowLeftIcon size={14} />
            <span>Back to Messages</span>
          </Link>
        </div>

        <GlassCard variant="strong" padding="lg" className="text-center space-y-4">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-[20px] bg-gradient-to-br from-red-50 to-white/90 text-[#DC2626] border border-red-200/70 shadow-inner">
            <LockIcon size={28} />
          </div>
          <h1 className="text-xl font-extrabold text-[#17211D]">Conversation unavailable</h1>
          <p className="mx-auto max-w-md text-sm text-[#4E5D55] leading-relaxed">
            This conversation either does not exist or you are not a verified participant in this
            thread.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <GlassLinkButton href="/messages" variant="primary" size="md">
              <ArrowLeftIcon size={15} />
              <span>Return to Inbox</span>
            </GlassLinkButton>
          </div>
        </GlassCard>
      </GlassPageContainer>
    );
  }

  const [conversationResult, messagesResult] = await Promise.all([
    supabase
      .from('conversations')
      .select(`
        id,
        conversation_type,
        title,
        updated_at,
        members:conversation_members(
          user_id,
          profile:profiles(id, display_name, username, avatar_path)
        )
      `)
      .eq('id', id)
      .maybeSingle(),
    supabase
      .from('messages')
      .select(`
        id,
        conversation_id,
        sender_id,
        body,
        sent_at,
        is_deleted,
        sender:profiles(id, username, display_name, avatar_path)
      `)
      .eq('conversation_id', id)
      .eq('is_deleted', false)
      .order('sent_at', { ascending: true })
      .limit(60),
  ]);

  // Update read cursor best-effort
  await supabase
    .from('conversation_members')
    .update({ last_read_at: new Date().toISOString() })
    .eq('conversation_id', id)
    .eq('user_id', user.id);

  const conv = conversationResult.data as ConversationDetailRow | null;
  const otherEntry = conv?.members?.find((m) => m.user_id !== user.id);
  const otherProfile = firstOf(otherEntry?.profile);
  const threadTitle = otherProfile?.display_name || conv?.title || 'Community Member';
  const threadSubtitle = otherProfile?.username
    ? `@${otherProfile.username}`
    : 'Verified conversation participant';

  const initialMessages = ((messagesResult.data as ThreadMessage[] | null) || []).filter(
    (m) => !m.is_deleted
  );

  return (
    <GlassPageContainer size="medium" className="space-y-4 sm:space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/messages" className="liquid-pill text-xs">
          <ArrowLeftIcon size={14} />
          <span>Back to Inbox</span>
        </Link>
        <GlassBadge tone="sage" icon={<LockIcon size={12} />}>
          Row-Level Security Active
        </GlassBadge>
      </div>

      <ChatThreadClient
        conversationId={id}
        currentUserId={user.id}
        threadTitle={threadTitle}
        threadSubtitle={threadSubtitle}
        conversationType={conv?.conversation_type ?? 'direct'}
        initialMessages={initialMessages}
        initialError={
          messagesResult.error ? 'Could not load complete message history. Tap Refresh to retry.' : null
        }
      />

      <GlassAlert
        tone="info"
        icon={<ShieldCheckIcon size={17} className="text-[#245B45]" />}
      >
        Keep personal addresses and financial details private. KINNIPAW never asks for transfer fees
        to coordinate reunions, rescues, or lawful adoptions.
      </GlassAlert>
    </GlassPageContainer>
  );
}
