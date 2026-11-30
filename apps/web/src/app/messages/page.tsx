import React from 'react';
import Link from 'next/link';
import { formatBdDate } from '@kinnipaw/utils';
import { createClient } from '@/lib/supabase/server';
import {
  GlassAlert,
  GlassBadge,
  GlassCard,
  GlassEmptyState,
  GlassHero,
  GlassLinkButton,
  GlassPageContainer,
} from '@/components/ui/liquid';
import {
  AlertTriangleIcon,
  ArrowRightIcon,
  BellIcon,
  ClockIcon,
  LockIcon,
  LogInIcon,
  MessageCircleIcon,
  ShieldCheckIcon,
} from '@/components/ui/icons';

interface MemberProfile {
  id: string;
  display_name: string | null;
  username: string | null;
  avatar_path: string | null;
}

interface ConversationMember {
  user_id: string;
  profile: MemberProfile | MemberProfile[] | null;
}

interface ConversationMessage {
  id: string;
  body: string | null;
  sent_at: string;
  sender_id: string;
  is_deleted?: boolean;
}

interface ConversationRow {
  id: string;
  conversation_type: string | null;
  title: string | null;
  updated_at: string;
  members?: ConversationMember[];
  messages?: ConversationMessage[];
}

export default async function MessagesPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let conversations: ConversationRow[] = [];
  let loadError = false;

  if (user) {
    const { data: memberRows, error: memberError } = await supabase
      .from('conversation_members')
      .select('conversation_id')
      .eq('user_id', user.id)
      .limit(50);

    if (memberError) {
      loadError = true;
    } else if (memberRows && memberRows.length > 0) {
      const convIds = memberRows.map((m) => m.conversation_id);
      const { data, error: convError } = await supabase
        .from('conversations')
        .select(`
          id,
          conversation_type,
          title,
          updated_at,
          members:conversation_members(
            user_id,
            profile:profiles(id, display_name, username, avatar_path)
          ),
          messages:messages(id, body, sent_at, sender_id, is_deleted)
        `)
        .in('id', convIds)
        .order('updated_at', { ascending: false })
        .order('sent_at', { referencedTable: 'messages', ascending: false })
        .limit(5, { referencedTable: 'messages' })
        .limit(50);

      if (convError) {
        loadError = true;
      } else {
        conversations = (data as ConversationRow[] | null) || [];
      }
    }
  }

  return (
    <GlassPageContainer size="medium" className="space-y-6">
      <GlassHero
        eyebrow={
          <GlassBadge tone="dark" icon={<LockIcon size={13} />}>
            Private Guardian Inbox
          </GlassBadge>
        }
        title="Messages"
        description="Private and secure conversations between adopters, guardians, and rescuers."
        actions={
          <GlassLinkButton href="/notifications" variant="glass" size="sm">
            <BellIcon size={15} />
            <span>Notifications</span>
          </GlassLinkButton>
        }
      />

      <GlassAlert
        tone="info"
        icon={<ShieldCheckIcon size={17} className="text-[#245B45]" />}
      >
        Direct conversations are protected by row-level security. Only verified participants in a
        thread can view or send messages.
      </GlassAlert>

      {!user ? (
        <GlassCard variant="warm" padding="lg" className="text-center space-y-4">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-[20px] bg-white/80 text-[#8C4328] border border-[#D98769]/30 shadow-inner">
            <LockIcon size={28} />
          </div>
          <h2 className="text-lg font-extrabold text-[#17211D]">Sign in to view your inbox</h2>
          <p className="mx-auto max-w-md text-sm text-[#4E5D55] leading-relaxed">
            Your private conversations with animal guardians, adopters, and rescue responders are
            protected by authentication and Row-Level Security.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <GlassLinkButton href="/sign-in" variant="primary" size="md">
              <LogInIcon size={16} />
              <span>Sign In to View Inbox</span>
            </GlassLinkButton>
            <GlassLinkButton href="/sign-up" variant="glass" size="md">
              <span>Create Account</span>
            </GlassLinkButton>
          </div>
        </GlassCard>
      ) : loadError ? (
        <GlassAlert
          tone="danger"
          icon={<AlertTriangleIcon size={17} />}
          title="Unable to load messages"
        >
          We could not load your inbox threads right now. Please refresh the page and try again.
        </GlassAlert>
      ) : conversations.length === 0 ? (
        <GlassEmptyState
          icon={<MessageCircleIcon size={28} />}
          title="No active conversations"
          description="When you message an animal guardian, adopter, or rescue coordinator, your conversations will appear here."
          action={
            <GlassLinkButton href="/adoption" variant="primary" size="md">
              <span>Explore Adoptions</span>
              <ArrowRightIcon size={15} />
            </GlassLinkButton>
          }
        />
      ) : (
        <GlassCard variant="strong" padding="none" className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#245B45]/10 bg-white/45 px-5 py-3.5 sm:px-6">
            <div className="flex items-center gap-2 text-xs font-bold text-[#17211D]">
              <MessageCircleIcon size={15} className="text-[#245B45]" />
              <span>
                {conversations.length}{' '}
                {conversations.length === 1 ? 'Active Thread' : 'Active Threads'}
              </span>
            </div>
            <GlassBadge tone="forest" icon={<LockIcon size={11} />}>
              RLS Protected
            </GlassBadge>
          </div>

          <div className="divide-y divide-[#245B45]/10">
            {conversations.map((conv) => {
              const otherEntry = conv.members?.find((m) => m.user_id !== user.id);
              const otherMember = Array.isArray(otherEntry?.profile)
                ? otherEntry.profile[0]
                : otherEntry?.profile;

              const visibleMessages = (conv.messages || [])
                .filter((m) => !m.is_deleted)
                .sort(
                  (a, b) => new Date(a.sent_at).getTime() - new Date(b.sent_at).getTime()
                );
              const lastMessage = visibleMessages[visibleMessages.length - 1];
              const isOutgoing = Boolean(lastMessage && lastMessage.sender_id === user.id);
              const displayName =
                otherMember?.display_name || conv.title || 'Community Member';
              const initial = displayName[0]?.toUpperCase() || 'U';

              return (
                <Link
                  key={conv.id}
                  href={`/messages/${conv.id}`}
                  className="group flex min-w-0 items-center gap-3 px-4 py-4 transition hover:bg-white/65 sm:gap-4 sm:px-6"
                >
                  <div className="relative shrink-0">
                    <div className="flex h-11 w-11 sm:h-12 sm:w-12 items-center justify-center rounded-full bg-gradient-to-br from-[#2D6F55] via-[#245B45] to-[#173D2E] text-base font-bold text-white shadow-[0_6px_16px_-4px_rgba(36,91,69,0.45),inset_0_1px_0_rgba(255,255,255,0.28)]">
                      {initial}
                    </div>
                  </div>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex min-w-0 items-center justify-between gap-2">
                      <div className="flex min-w-0 flex-1 items-center gap-2">
                        <h3 className="truncate text-sm font-bold text-[#17211D] group-hover:text-[#245B45] transition">
                          {displayName}
                        </h3>
                        {conv.conversation_type && (
                          <GlassBadge
                            tone="sage"
                            className="hidden sm:inline-flex shrink-0 px-2 py-0.5 text-[10px] capitalize"
                          >
                            {conv.conversation_type.replace(/_/g, ' ')}
                          </GlassBadge>
                        )}
                      </div>
                      {lastMessage && (
                        <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-[#4E5D55]">
                          <ClockIcon size={11} className="shrink-0" />
                          <span>{formatBdDate(lastMessage.sent_at)}</span>
                        </span>
                      )}
                    </div>

                    <div className="flex min-w-0 items-center gap-2 overflow-hidden">
                      {lastMessage ? (
                        <p
                          className={`min-w-0 max-w-full truncate px-3 py-1.5 text-xs leading-snug ${
                            isOutgoing ? 'liquid-bubble-out' : 'liquid-bubble-in text-[#36453E]'
                          }`}
                        >
                          {isOutgoing && (
                            <span className="mr-1 font-semibold opacity-85">You:</span>
                          )}
                          {lastMessage.body || 'Attachment shared'}
                        </p>
                      ) : (
                        <p className="min-w-0 truncate text-xs italic text-[#4E5D55]">
                          No messages yet in this conversation
                        </p>
                      )}
                    </div>
                  </div>

                  <ArrowRightIcon
                    size={16}
                    className="shrink-0 text-[#66856C] opacity-60 transition duration-200 group-hover:translate-x-0.5 group-hover:text-[#245B45] group-hover:opacity-100"
                  />
                </Link>
              );
            })}
          </div>
        </GlassCard>
      )}
    </GlassPageContainer>
  );
}
