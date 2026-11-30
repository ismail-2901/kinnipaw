'use client';

import React, { useEffect, useRef, useState } from 'react';
import { formatBdDateTime } from '@kinnipaw/utils';
import {
  GlassAlert,
  GlassBadge,
  GlassButton,
  GlassCard,
  GlassLinkButton,
} from '@/components/ui/liquid';
import {
  AlertTriangleIcon,
  ClockIcon,
  LockIcon,
  MessageCircleIcon,
  SendIcon,
} from '@/components/ui/icons';

export interface ThreadMessageSender {
  id?: string;
  username?: string | null;
  display_name?: string | null;
  avatar_path?: string | null;
}

export interface ThreadMessage {
  id: string;
  conversation_id: string;
  sender_id: string;
  body: string | null;
  sent_at: string;
  is_deleted?: boolean;
  sender?: ThreadMessageSender | ThreadMessageSender[] | null;
  _optimistic?: boolean;
}

interface ChatThreadClientProps {
  conversationId: string;
  currentUserId: string;
  threadTitle: string;
  threadSubtitle?: string | null;
  conversationType?: string | null;
  initialMessages: ThreadMessage[];
  initialError?: string | null;
}

interface ApiEnvelope<T> {
  data?: T;
  error?: { code?: string; message?: string };
}

function firstOf<T>(value: T | T[] | null | undefined): T | undefined {
  return Array.isArray(value) ? value[0] : value ?? undefined;
}

export function ChatThreadClient({
  conversationId,
  currentUserId,
  threadTitle,
  threadSubtitle,
  conversationType,
  initialMessages,
  initialError = null,
}: ChatThreadClientProps) {
  const [messages, setMessages] = useState<ThreadMessage[]>(initialMessages);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(initialError);
  const [authRequired, setAuthRequired] = useState(false);

  const listEndRef = useRef<HTMLDivElement | null>(null);
  const initialInitial = threadTitle.trim().charAt(0).toUpperCase() || 'K';

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length]);

  const handleRefresh = async () => {
    setRefreshing(true);
    setError(null);

    try {
      const res = await fetch(
        `/api/v1/conversations/${encodeURIComponent(conversationId)}/messages?limit=50`,
        {
          method: 'GET',
          cache: 'no-store',
        }
      );

      let json: ApiEnvelope<ThreadMessage[]> | null = null;
      try {
        json = (await res.json()) as ApiEnvelope<ThreadMessage[]>;
      } catch {
        json = null;
      }

      if (res.status === 401) {
        setAuthRequired(true);
        setError('Your session has expired. Please sign in again to continue messaging.');
        return;
      }

      if (!res.ok) {
        throw new Error(json?.error?.message || 'Unable to refresh messages right now.');
      }

      if (Array.isArray(json?.data)) {
        setMessages(json.data.filter((m) => !m.is_deleted));
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to refresh messages.');
    } finally {
      setRefreshing(false);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || sending) return;

    const optimisticId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const optimisticMessage: ThreadMessage = {
      id: optimisticId,
      conversation_id: conversationId,
      sender_id: currentUserId,
      body: trimmed,
      sent_at: new Date().toISOString(),
      _optimistic: true,
    };

    setSending(true);
    setError(null);
    setDraft('');
    setMessages((prev) => [...prev, optimisticMessage]);

    try {
      const res = await fetch(
        `/api/v1/conversations/${encodeURIComponent(conversationId)}/messages`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ body: trimmed }),
        }
      );

      let json: ApiEnvelope<ThreadMessage> | null = null;
      try {
        json = (await res.json()) as ApiEnvelope<ThreadMessage>;
      } catch {
        json = null;
      }

      if (res.status === 401) {
        setAuthRequired(true);
        setMessages((prev) => prev.filter((m) => m.id !== optimisticId));
        setDraft(trimmed);
        setError('Please sign in to send messages in this conversation.');
        return;
      }

      if (!res.ok || !json?.data) {
        throw new Error(json?.error?.message || 'Failed to send message.');
      }

      const savedMessage = json.data;
      setMessages((prev) =>
        prev.map((m) => (m.id === optimisticId ? savedMessage : m))
      );
    } catch (err: unknown) {
      setMessages((prev) => prev.filter((m) => m.id !== optimisticId));
      setDraft(trimmed);
      setError(err instanceof Error ? err.message : 'Unable to send message. Please try again.');
    } finally {
      setSending(false);
    }
  };

  return (
    <GlassCard variant="strong" padding="none" className="overflow-hidden flex flex-col">
      {/* Telegram Liquid Glass Thread Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#245B45]/10 bg-white/55 px-4 py-3.5 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#2D6F55] via-[#245B45] to-[#173D2E] text-sm font-bold text-white shadow-[0_6px_16px_-4px_rgba(36,91,69,0.45),inset_0_1px_0_rgba(255,255,255,0.28)]">
            {initialInitial}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-sm font-extrabold text-[#17211D] sm:text-base">
                {threadTitle}
              </h1>
              {conversationType && (
                <GlassBadge tone="sage" className="px-2 py-0.5 text-[10px] capitalize">
                  {conversationType.replace(/_/g, ' ')}
                </GlassBadge>
              )}
            </div>
            <p className="truncate text-xs text-[#4E5D55]">
              {threadSubtitle || 'RLS-protected private guardian thread'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <GlassBadge tone="forest" icon={<LockIcon size={11} />} className="hidden sm:inline-flex">
            Private Thread
          </GlassBadge>
          <GlassButton
            type="button"
            variant="glass"
            size="sm"
            disabled={refreshing}
            onClick={handleRefresh}
            aria-label="Refresh conversation messages"
          >
            <ClockIcon size={13} />
            <span>{refreshing ? 'Refreshing...' : 'Refresh'}</span>
          </GlassButton>
        </div>
      </div>

      {/* Inline Alert Banner */}
      {error && (
        <div className="px-4 pt-4 sm:px-6">
          <GlassAlert tone="danger" icon={<AlertTriangleIcon size={16} />}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="break-words">{error}</span>
              {authRequired ? (
                <GlassLinkButton href="/sign-in" variant="primary" size="sm">
                  Sign In
                </GlassLinkButton>
              ) : (
                <GlassButton type="button" variant="glass" size="sm" onClick={handleRefresh}>
                  Retry
                </GlassButton>
              )}
            </div>
          </GlassAlert>
        </div>
      )}

      {/* Message Stream */}
      <div
        role="log"
        aria-live="polite"
        aria-label="Conversation messages"
        className="flex-1 min-h-[320px] max-h-[60vh] overflow-y-auto px-4 py-5 sm:px-6 space-y-3"
      >
        {messages.length === 0 ? (
          <div className="flex h-full min-h-[240px] flex-col items-center justify-center text-center px-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-[20px] bg-gradient-to-br from-[#E5F0EA] to-white/90 text-[#245B45] border border-white/80 shadow-inner">
              <MessageCircleIcon size={24} />
            </div>
            <h2 className="mt-3.5 text-base font-bold text-[#17211D]">Start the conversation</h2>
            <p className="mt-1 max-w-sm text-xs leading-relaxed text-[#4E5D55]">
              Send a message below to coordinate care, adoption, lost-and-found updates, or rescue
              support safely.
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            const isOutgoing = msg.sender_id === currentUserId;
            const senderObj = firstOf(msg.sender);
            const senderName =
              senderObj?.display_name || (senderObj?.username ? `@${senderObj.username}` : 'Member');

            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isOutgoing ? 'items-end' : 'items-start'}`}
              >
                {!isOutgoing && (
                  <span className="mb-1 px-2 text-[11px] font-semibold text-[#4E5D55] break-words">
                    {senderName}
                  </span>
                )}
                <div
                  className={`max-w-[88%] sm:max-w-[75%] px-4 py-2.5 text-sm leading-relaxed break-words whitespace-pre-wrap ${
                    isOutgoing ? 'liquid-bubble-out' : 'liquid-bubble-in'
                  } ${msg._optimistic ? 'opacity-80' : ''}`}
                >
                  <p>{msg.body || 'Attachment shared'}</p>
                  <p
                    className={`mt-1.5 text-[10px] font-medium ${
                      isOutgoing ? 'text-emerald-100/80 text-right' : 'text-[#4E5D55]/85'
                    }`}
                  >
                    {msg._optimistic ? 'Sending...' : formatBdDateTime(msg.sent_at)}
                  </p>
                </div>
              </div>
            );
          })
        )}
        <div ref={listEndRef} />
      </div>

      {/* Liquid Glass Composer */}
      <form
        onSubmit={handleSend}
        className="border-t border-[#245B45]/10 bg-white/60 p-3 sm:p-4"
      >
        <label htmlFor="chat-message-input" className="sr-only">
          Write a message
        </label>
        <div className="flex items-end gap-2 sm:gap-3">
          <textarea
            id="chat-message-input"
            rows={1}
            maxLength={5000}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                if (draft.trim() && !sending) {
                  void handleSend(e);
                }
              }
            }}
            placeholder="Write a message... (Enter to send, Shift+Enter for new line)"
            className="liquid-input min-w-0 flex-1 resize-none leading-snug"
            disabled={sending || authRequired}
          />
          <GlassButton
            type="submit"
            variant="primary"
            size="md"
            disabled={sending || authRequired || !draft.trim()}
            className="shrink-0"
            aria-label="Send message"
          >
            <SendIcon size={16} />
            <span className="hidden sm:inline">{sending ? 'Sending...' : 'Send'}</span>
          </GlassButton>
        </div>
      </form>
    </GlassCard>
  );
}
