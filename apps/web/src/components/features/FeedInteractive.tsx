'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { formatBdDate } from '@kinnipaw/utils';
import {
  GlassAlert,
  GlassBadge,
  GlassButton,
  GlassCard,
  GlassLinkButton,
} from '@/components/ui/liquid';
import {
  AlertTriangleIcon,
  CheckCircleIcon,
  ClockIcon,
  HeartIcon,
  LogInIcon,
  MessageCircleIcon,
  PawIcon,
  SendIcon,
  ShieldCheckIcon,
  XIcon,
} from '@/components/ui/icons';

type ComposerPostType = 'text' | 'care_tip' | 'link';
type ReportReason =
  | 'spam'
  | 'harassment'
  | 'misinformation'
  | 'animal_cruelty'
  | 'illegal_trade'
  | 'other';

interface ProfileSummary {
  id: string;
  username: string | null;
  display_name: string | null;
}

export interface FeedPostItem {
  id: string;
  body: string | null;
  post_type: string;
  created_at: string;
  formatted_date: string;
  author: ProfileSummary | null;
  comment_count: number;
  reaction_count: number;
  user_reacted: boolean;
  user_reaction_type: string | null;
}

interface FeedCommentItem {
  id: string;
  post_id: string;
  body: string;
  created_at: string;
  author: ProfileSummary | null;
}

const POST_TYPE_OPTIONS: ReadonlyArray<{ value: ComposerPostType; label: string }> = [
  { value: 'text', label: 'Story / Update' },
  { value: 'care_tip', label: 'Care Tip' },
  { value: 'link', label: 'Resource / Link' },
];

const REPORT_REASON_OPTIONS: ReadonlyArray<{ value: ReportReason; label: string }> = [
  { value: 'animal_cruelty', label: 'Animal cruelty or neglect' },
  { value: 'illegal_trade', label: 'Illegal wildlife trade or sale' },
  { value: 'misinformation', label: 'Harmful care misinformation' },
  { value: 'harassment', label: 'Harassment or abuse' },
  { value: 'spam', label: 'Spam or commercial promotion' },
  { value: 'other', label: 'Other safety concern' },
];

async function safeParseJson(res: Response): Promise<{
  data?: unknown;
  error?: { code?: string; message?: string } | null;
} | null> {
  try {
    return (await res.json()) as {
      data?: unknown;
      error?: { code?: string; message?: string } | null;
    };
  } catch {
    return null;
  }
}

function normalizeAuthor(raw: unknown): ProfileSummary | null {
  if (!raw) return null;
  const item = Array.isArray(raw) ? raw[0] : raw;
  if (!item || typeof item !== 'object') return null;
  const rec = item as Record<string, unknown>;
  return {
    id: typeof rec.id === 'string' ? rec.id : '',
    username: typeof rec.username === 'string' ? rec.username : null,
    display_name: typeof rec.display_name === 'string' ? rec.display_name : null,
  };
}

function formatPostTypeLabel(postType: string): string {
  return postType.replace(/_/g, ' ');
}

export function FeedComposer() {
  const router = useRouter();
  const [body, setBody] = useState('');
  const [postType, setPostType] = useState<ComposerPostType>('text');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [requiresAuth, setRequiresAuth] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);

  const successTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (successTimerRef.current) {
        clearTimeout(successTimerRef.current);
      }
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = body.trim();

    if (!trimmed) {
      setError('Please write a message before publishing your post.');
      return;
    }

    if (trimmed.length > 5000) {
      setError('Post content must be 5,000 characters or fewer.');
      return;
    }

    setSubmitting(true);
    setError(null);
    setRequiresAuth(false);
    setSuccess(null);

    try {
      const res = await fetch('/api/v1/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          body: trimmed,
          post_type: postType,
          visibility: 'public',
        }),
      });

      const json = await safeParseJson(res);

      if (!res.ok) {
        if (res.status === 401) {
          setRequiresAuth(true);
          setError('Your session has expired. Please sign in to publish a post.');
          return;
        }
        setError(json?.error?.message || `Failed to publish post (HTTP ${res.status}).`);
        return;
      }

      setBody('');
      setPostType('text');
      setSuccess('Your post is now live in the public community feed.');
      router.refresh();

      if (successTimerRef.current) {
        clearTimeout(successTimerRef.current);
      }
      successTimerRef.current = setTimeout(() => {
        setSuccess(null);
      }, 4500);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Network error while publishing post.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <GlassCard variant="strong" padding="md">
      <div className="mb-3 flex items-center gap-2.5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#2D6F55] to-[#1B4736] text-white shadow-sm">
          <PawIcon size={17} />
        </span>
        <div className="min-w-0">
          <h2 className="text-base font-bold text-[#17211D]">
            Share an animal care update or story
          </h2>
          <p className="text-xs text-[#4E5D55]">
            Helpful tips, recovery journeys, and responsible care moments
          </p>
        </div>
      </div>

      {error && (
        <GlassAlert
          tone={requiresAuth ? 'warning' : 'danger'}
          icon={<AlertTriangleIcon size={17} className={requiresAuth ? 'text-[#8C4328]' : 'text-red-700'} />}
          className="mb-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>{error}</span>
            {requiresAuth && (
              <GlassLinkButton href="/sign-in" variant="primary" size="sm">
                <LogInIcon size={14} />
                <span>Sign In</span>
              </GlassLinkButton>
            )}
          </div>
        </GlassAlert>
      )}

      {success && (
        <GlassAlert
          tone="success"
          icon={<CheckCircleIcon size={17} className="text-emerald-700" />}
          className="mb-4"
        >
          {success}
        </GlassAlert>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Post category">
          {POST_TYPE_OPTIONS.map((option) => {
            const active = postType === option.value;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={active}
                onClick={() => setPostType(option.value)}
                className={active ? 'liquid-pill liquid-pill-active' : 'liquid-pill'}
              >
                {option.label}
              </button>
            );
          })}
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between gap-2">
            <label htmlFor="feed-post-body" className="sr-only">
              Share an animal care update or story
            </label>
            <span className="ml-auto text-[11px] font-medium text-[#4E5D55]">
              {body.length}/5000
            </span>
          </div>
          <textarea
            id="feed-post-body"
            name="body"
            required
            maxLength={5000}
            rows={3}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder={
              postType === 'care_tip'
                ? 'Share a helpful, responsible animal care tip...'
                : postType === 'link'
                  ? 'Share a verified welfare resource or helpful link with context...'
                  : 'Share advice, a rescue moment, or ask the community...'
            }
            className="liquid-input min-h-[100px] resize-y"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <GlassBadge tone="sage" icon={<ShieldCheckIcon size={13} />}>
            Public Community Feed
          </GlassBadge>
          <GlassButton
            type="submit"
            variant="primary"
            size="md"
            disabled={submitting || body.trim().length === 0}
          >
            <SendIcon size={15} />
            <span>{submitting ? 'Publishing...' : 'Publish Post'}</span>
          </GlassButton>
        </div>
      </form>
    </GlassCard>
  );
}

export interface FeedPostCardProps {
  post: FeedPostItem;
  isAuthenticated: boolean;
}

export function FeedPostCard({ post, isAuthenticated }: FeedPostCardProps) {
  const [reacted, setReacted] = useState(post.user_reacted);
  const [reactionType, setReactionType] = useState<string | null>(post.user_reaction_type);
  const [reactionCount, setReactionCount] = useState(post.reaction_count);
  const [reactPending, setReactPending] = useState(false);
  const [actionNotice, setActionNotice] = useState<{
    tone: 'warning' | 'danger' | 'success';
    message: string;
    showSignIn?: boolean;
  } | null>(null);

  // Comments state
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [commentsLoaded, setCommentsLoaded] = useState(false);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentsError, setCommentsError] = useState<string | null>(null);
  const [comments, setComments] = useState<FeedCommentItem[]>([]);
  const [commentCount, setCommentCount] = useState(post.comment_count);
  const [newComment, setNewComment] = useState('');
  const [commentSubmitting, setCommentSubmitting] = useState(false);
  const [commentSubmitError, setCommentSubmitError] = useState<string | null>(null);
  const [commentNeedsAuth, setCommentNeedsAuth] = useState(false);

  // Report state
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState<ReportReason>('animal_cruelty');
  const [reportDetails, setReportDetails] = useState('');
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const [reportSubmitted, setReportSubmitted] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);
  const [reportNeedsAuth, setReportNeedsAuth] = useState(false);

  const authorName =
    post.author?.display_name || post.author?.username || 'Community Member';

  const handleToggleReaction = async () => {
    if (!isAuthenticated) {
      setActionNotice({
        tone: 'warning',
        message: 'Sign in to react to community posts.',
        showSignIn: true,
      });
      return;
    }

    if (reactPending) return;

    const prevReacted = reacted;
    const prevType = reactionType;
    const prevCount = reactionCount;
    const targetType = prevReacted ? prevType || 'love' : 'love';

    // Optimistic update
    setReactPending(true);
    setActionNotice(null);
    setReacted(!prevReacted);
    setReactionType(!prevReacted ? targetType : null);
    setReactionCount(Math.max(0, prevCount + (!prevReacted ? 1 : -1)));

    try {
      const res = await fetch(`/api/v1/posts/${post.id}/reactions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reaction_type: targetType }),
      });

      const json = await safeParseJson(res);

      if (!res.ok) {
        setReacted(prevReacted);
        setReactionType(prevType);
        setReactionCount(prevCount);
        setActionNotice({
          tone: res.status === 401 ? 'warning' : 'danger',
          message:
            res.status === 401
              ? 'Please sign in to react to posts.'
              : json?.error?.message || 'Could not update your reaction.',
          showSignIn: res.status === 401,
        });
        return;
      }

      const payload = json?.data as { action?: string } | null;
      if (payload?.action === 'added') {
        setReacted(true);
        setReactionType(targetType);
        setReactionCount(prevReacted ? prevCount : prevCount + 1);
      } else if (payload?.action === 'removed') {
        setReacted(false);
        setReactionType(null);
        setReactionCount(Math.max(0, prevReacted ? prevCount - 1 : prevCount));
      } else if (payload?.action === 'updated') {
        setReacted(true);
        setReactionType(targetType);
        setReactionCount(prevCount);
      }
    } catch (err: unknown) {
      setReacted(prevReacted);
      setReactionType(prevType);
      setReactionCount(prevCount);
      setActionNotice({
        tone: 'danger',
        message: err instanceof Error ? err.message : 'Network error updating reaction.',
      });
    } finally {
      setReactPending(false);
    }
  };

  const fetchComments = async () => {
    setCommentsLoading(true);
    setCommentsError(null);
    try {
      const res = await fetch(`/api/v1/posts/${post.id}/comments`, {
        method: 'GET',
        headers: { Accept: 'application/json' },
      });
      const json = await safeParseJson(res);
      if (!res.ok) {
        setCommentsError(json?.error?.message || `Failed to load comments (HTTP ${res.status}).`);
        return;
      }
      const rawList = Array.isArray(json?.data) ? json.data : [];
      const parsed: FeedCommentItem[] = rawList.map((item) => {
        const rec = item as Record<string, unknown>;
        return {
          id: String(rec.id ?? ''),
          post_id: String(rec.post_id ?? post.id),
          body: String(rec.body ?? ''),
          created_at: String(rec.created_at ?? ''),
          author: normalizeAuthor(rec.author),
        };
      });
      setComments(parsed);
      setCommentCount(parsed.length);
      setCommentsLoaded(true);
    } catch (err: unknown) {
      setCommentsError(err instanceof Error ? err.message : 'Network error loading comments.');
    } finally {
      setCommentsLoading(false);
    }
  };

  const handleToggleComments = () => {
    const nextOpen = !commentsOpen;
    setCommentsOpen(nextOpen);
    if (nextOpen && !commentsLoaded && !commentsLoading) {
      void fetchComments();
    }
  };

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newComment.trim();
    if (!trimmed) {
      setCommentSubmitError('Please enter a comment before posting.');
      return;
    }

    setCommentSubmitting(true);
    setCommentSubmitError(null);
    setCommentNeedsAuth(false);

    try {
      const res = await fetch(`/api/v1/posts/${post.id}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: trimmed }),
      });

      const json = await safeParseJson(res);
      if (!res.ok) {
        if (res.status === 401) {
          setCommentNeedsAuth(true);
          setCommentSubmitError('Please sign in to post a comment.');
          return;
        }
        setCommentSubmitError(json?.error?.message || `Could not post comment (HTTP ${res.status}).`);
        return;
      }

      const rec = (json?.data ?? null) as Record<string, unknown> | null;
      if (rec && typeof rec.id === 'string') {
        const created: FeedCommentItem = {
          id: rec.id,
          post_id: String(rec.post_id ?? post.id),
          body: String(rec.body ?? trimmed),
          created_at: String(rec.created_at ?? new Date().toISOString()),
          author: normalizeAuthor(rec.author),
        };
        setComments((prev) => [...prev, created]);
        setCommentCount((c) => c + 1);
      } else {
        void fetchComments();
      }
      setNewComment('');
      setCommentsLoaded(true);
    } catch (err: unknown) {
      setCommentSubmitError(
        err instanceof Error ? err.message : 'Network error while posting comment.'
      );
    } finally {
      setCommentSubmitting(false);
    }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      setReportNeedsAuth(true);
      setReportError('Please sign in to report posts for moderation review.');
      return;
    }

    setReportSubmitting(true);
    setReportError(null);
    setReportNeedsAuth(false);

    try {
      const payload: {
        post_id: string;
        reason: ReportReason;
        details?: string;
      } = {
        post_id: post.id,
        reason: reportReason,
      };
      const trimmedDetails = reportDetails.trim();
      if (trimmedDetails) {
        payload.details = trimmedDetails;
      }

      const res = await fetch('/api/v1/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const json = await safeParseJson(res);
      if (!res.ok) {
        if (res.status === 401) {
          setReportNeedsAuth(true);
          setReportError('Please sign in to submit a safety report.');
          return;
        }
        setReportError(json?.error?.message || `Failed to submit report (HTTP ${res.status}).`);
        return;
      }

      setReportSubmitted(true);
      setReportDetails('');
      setReportOpen(false);
      setActionNotice({
        tone: 'success',
        message: 'Report submitted for human moderation review. Thank you for keeping KINNIPAW safe.',
      });
    } catch (err: unknown) {
      setReportError(err instanceof Error ? err.message : 'Network error submitting report.');
    } finally {
      setReportSubmitting(false);
    }
  };

  return (
    <article>
      <GlassCard interactive padding="md">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#2D6F55] to-[#1B4736] text-sm font-bold text-white shadow-sm">
              {authorName[0]?.toUpperCase() || 'U'}
            </div>
            <div className="min-w-0">
              <h3 className="truncate text-sm font-bold text-[#17211D]">{authorName}</h3>
              <p className="mt-0.5 flex items-center gap-1 text-[11px] text-[#4E5D55]">
                <ClockIcon size={12} className="shrink-0 text-[#66856C]" />
                <span>{post.formatted_date}</span>
              </p>
            </div>
          </div>

          <GlassBadge tone="forest" className="capitalize">
            {formatPostTypeLabel(post.post_type)}
          </GlassBadge>
        </div>

        <p className="mt-4 whitespace-pre-wrap break-words text-sm leading-relaxed text-[#17211D]/90">
          {post.body || ''}
        </p>

        {/* Action Bar */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[#245B45]/10 pt-3.5 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleToggleReaction()}
              disabled={reactPending}
              aria-pressed={reacted}
              aria-label={reacted ? 'Remove reaction from post' : 'Love this post'}
              className={
                reacted
                  ? 'inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#D98769]/45 bg-[#D98769]/18 px-3.5 py-1.5 font-semibold text-[#8C4328] transition hover:bg-[#D98769]/25 disabled:opacity-60'
                  : 'inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/80 bg-white/65 px-3.5 py-1.5 font-semibold text-[#245B45] transition hover:border-[#245B45]/25 hover:bg-white/90 disabled:opacity-60'
              }
            >
              <HeartIcon
                size={14}
                className={reacted ? 'fill-[#D98769] text-[#B86548]' : 'text-[#D98769]'}
              />
              <span>
                {reacted ? 'Loved' : 'Love'} ({reactionCount})
              </span>
            </button>

            <button
              type="button"
              onClick={handleToggleComments}
              aria-expanded={commentsOpen}
              aria-controls={`post-comments-${post.id}`}
              className={
                commentsOpen
                  ? 'inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#245B45]/30 bg-[#245B45]/12 px-3.5 py-1.5 font-semibold text-[#1B4736] transition'
                  : 'inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/80 bg-white/65 px-3.5 py-1.5 font-semibold text-[#4E5D55] transition hover:border-[#245B45]/25 hover:bg-white/90'
              }
            >
              <MessageCircleIcon size={14} className="text-[#245B45]" />
              <span>
                {commentCount} {commentCount === 1 ? 'comment' : 'comments'}
              </span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setReportOpen((open) => !open);
              setReportError(null);
            }}
            disabled={reportSubmitted}
            aria-expanded={reportOpen}
            aria-controls={`post-report-${post.id}`}
            className="inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold text-[#66856C] transition hover:bg-red-500/10 hover:text-red-800 disabled:cursor-default disabled:opacity-60"
          >
            <AlertTriangleIcon size={13} />
            <span>{reportSubmitted ? 'Reported' : 'Report'}</span>
          </button>
        </div>

        {/* Inline Notice (e.g., auth prompt or report confirmation) */}
        {actionNotice && (
          <GlassAlert
            tone={actionNotice.tone}
            icon={
              actionNotice.tone === 'success' ? (
                <CheckCircleIcon size={16} className="text-emerald-700" />
              ) : (
                <AlertTriangleIcon
                  size={16}
                  className={actionNotice.tone === 'danger' ? 'text-red-700' : 'text-[#8C4328]'}
                />
              )
            }
            className="mt-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>{actionNotice.message}</span>
              {actionNotice.showSignIn && (
                <GlassLinkButton href="/sign-in" variant="primary" size="sm">
                  <LogInIcon size={13} />
                  <span>Sign In</span>
                </GlassLinkButton>
              )}
            </div>
          </GlassAlert>
        )}

        {/* Inline Report Panel */}
        {reportOpen && !reportSubmitted && (
          <div
            id={`post-report-${post.id}`}
            className="liquid-glass-warm mt-4 space-y-3 rounded-2xl p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertTriangleIcon size={16} className="shrink-0 text-[#8C4328]" />
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#5B2E1E]">
                  Report Content for Safety Review
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                aria-label="Close report panel"
                className="rounded-full p-1 text-[#5B2E1E] hover:bg-white/60"
              >
                <XIcon size={14} />
              </button>
            </div>

            {!isAuthenticated ? (
              <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#5B2E1E]">
                <span>Please sign in to flag content for human moderation review.</span>
                <GlassLinkButton href="/sign-in" variant="primary" size="sm">
                  <LogInIcon size={13} />
                  <span>Sign In</span>
                </GlassLinkButton>
              </div>
            ) : (
              <form onSubmit={handleReportSubmit} className="space-y-3">
                {reportError && (
                  <GlassAlert
                    tone={reportNeedsAuth ? 'warning' : 'danger'}
                    icon={<AlertTriangleIcon size={15} className="text-red-700" />}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span>{reportError}</span>
                      {reportNeedsAuth && (
                        <GlassLinkButton href="/sign-in" variant="primary" size="sm">
                          Sign In
                        </GlassLinkButton>
                      )}
                    </div>
                  </GlassAlert>
                )}

                <div>
                  <label
                    htmlFor={`report-reason-${post.id}`}
                    className="mb-1 block text-xs font-semibold text-[#5B2E1E]"
                  >
                    Reason
                  </label>
                  <select
                    id={`report-reason-${post.id}`}
                    value={reportReason}
                    onChange={(e) => setReportReason(e.target.value as ReportReason)}
                    className="liquid-input"
                  >
                    {REPORT_REASON_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor={`report-details-${post.id}`}
                    className="mb-1 block text-xs font-semibold text-[#5B2E1E]"
                  >
                    Additional context (optional)
                  </label>
                  <textarea
                    id={`report-details-${post.id}`}
                    rows={2}
                    maxLength={2000}
                    value={reportDetails}
                    onChange={(e) => setReportDetails(e.target.value)}
                    placeholder="Share brief context to help our moderation team review accurately..."
                    className="liquid-input resize-y"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2">
                  <GlassButton
                    type="button"
                    variant="glass"
                    size="sm"
                    onClick={() => setReportOpen(false)}
                  >
                    Cancel
                  </GlassButton>
                  <GlassButton
                    type="submit"
                    variant="danger"
                    size="sm"
                    disabled={reportSubmitting}
                  >
                    {reportSubmitting ? 'Submitting...' : 'Submit Report'}
                  </GlassButton>
                </div>
              </form>
            )}
          </div>
        )}

        {/* Expandable Comments Section */}
        {commentsOpen && (
          <div
            id={`post-comments-${post.id}`}
            className="mt-4 space-y-4 border-t border-[#245B45]/10 pt-4"
          >
            {commentsLoading ? (
              <div className="space-y-2.5" role="status" aria-label="Loading comments">
                <div className="liquid-skeleton h-14 w-full rounded-2xl" />
                <div className="liquid-skeleton h-14 w-5/6 rounded-2xl" />
              </div>
            ) : commentsError ? (
              <GlassAlert
                tone="danger"
                icon={<AlertTriangleIcon size={16} className="text-red-700" />}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>{commentsError}</span>
                  <button
                    type="button"
                    onClick={() => void fetchComments()}
                    className="liquid-pill px-3 py-1 text-xs text-[#1B4736]"
                  >
                    Retry
                  </button>
                </div>
              </GlassAlert>
            ) : comments.length === 0 ? (
              <p className="liquid-glass-subtle rounded-2xl px-4 py-3 text-center text-xs text-[#4E5D55]">
                No comments yet. Share a supportive reply below.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {comments.map((comment) => {
                  const commenterName =
                    comment.author?.display_name ||
                    comment.author?.username ||
                    'Community Member';
                  return (
                    <li
                      key={comment.id}
                      className="liquid-glass-subtle rounded-2xl px-3.5 py-3 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-[#17211D]">{commenterName}</span>
                        <span className="text-[11px] text-[#4E5D55]">
                          {formatBdDate(comment.created_at)}
                        </span>
                      </div>
                      <p className="mt-1.5 whitespace-pre-wrap break-words leading-relaxed text-[#17211D]/90">
                        {comment.body}
                      </p>
                    </li>
                  );
                })}
              </ul>
            )}

            {/* Add Comment Form */}
            {isAuthenticated ? (
              <form onSubmit={handleCommentSubmit} className="space-y-2.5">
                {commentSubmitError && (
                  <GlassAlert
                    tone={commentNeedsAuth ? 'warning' : 'danger'}
                    icon={<AlertTriangleIcon size={15} className="text-red-700" />}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span>{commentSubmitError}</span>
                      {commentNeedsAuth && (
                        <GlassLinkButton href="/sign-in" variant="primary" size="sm">
                          Sign In
                        </GlassLinkButton>
                      )}
                    </div>
                  </GlassAlert>
                )}

                <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                  <div className="min-w-0 flex-1">
                    <label htmlFor={`comment-input-${post.id}`} className="sr-only">
                      Write a comment
                    </label>
                    <textarea
                      id={`comment-input-${post.id}`}
                      rows={2}
                      maxLength={2000}
                      value={newComment}
                      onChange={(e) => setNewComment(e.target.value)}
                      placeholder="Write a helpful comment..."
                      className="liquid-input min-h-[64px] resize-y"
                    />
                  </div>
                  <GlassButton
                    type="submit"
                    variant="primary"
                    size="sm"
                    disabled={commentSubmitting || newComment.trim().length === 0}
                    className="w-full shrink-0 sm:w-auto"
                  >
                    <SendIcon size={14} />
                    <span>{commentSubmitting ? 'Posting...' : 'Comment'}</span>
                  </GlassButton>
                </div>
              </form>
            ) : (
              <div className="liquid-glass-subtle flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 text-xs text-[#4E5D55]">
                <span>Sign in to comment on this post.</span>
                <Link href="/sign-in" className="liquid-pill text-[#1B4736]">
                  <LogInIcon size={13} />
                  <span>Sign In</span>
                </Link>
              </div>
            )}
          </div>
        )}
      </GlassCard>
    </article>
  );
}
