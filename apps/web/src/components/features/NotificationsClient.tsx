'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { formatBdDateTime } from '@kinnipaw/utils';
import {
  GlassAlert,
  GlassBadge,
  GlassButton,
  GlassCard,
  GlassEmptyState,
  GlassLinkButton,
} from '@/components/ui/liquid';
import {
  AlertTriangleIcon,
  ArrowRightIcon,
  BellIcon,
  CheckCircleIcon,
  ClockIcon,
  HeartIcon,
  MessageCircleIcon,
  PawIcon,
  SirenIcon,
} from '@/components/ui/icons';

export interface NotificationItem {
  id: string;
  notification_type: string;
  payload?: { message?: string } | null;
  is_read: boolean;
  created_at: string;
}

interface NotificationsClientProps {
  initialNotifications: NotificationItem[];
}

interface ApiEnvelope {
  data?: unknown;
  error?: { code?: string; message?: string };
}

function getNotificationIcon(type: string) {
  const lower = type.toLowerCase();
  if (lower.includes('rescue') || lower.includes('emergency')) {
    return {
      icon: <SirenIcon size={18} />,
      accent: 'from-[#DC2626] to-[#B91C1C]',
    };
  }
  if (lower.includes('adoption')) {
    return {
      icon: <HeartIcon size={18} />,
      accent: 'from-[#D98769] to-[#B86548]',
    };
  }
  if (lower.includes('message')) {
    return {
      icon: <MessageCircleIcon size={18} />,
      accent: 'from-[#66856C] to-[#245B45]',
    };
  }
  return {
    icon: <PawIcon size={18} />,
    accent: 'from-[#2D6F55] to-[#1B4736]',
  };
}

export function NotificationsClient({ initialNotifications }: NotificationsClientProps) {
  const router = useRouter();
  const [notifications, setNotifications] = useState<NotificationItem[]>(initialNotifications);
  const [markingAll, setMarkingAll] = useState(false);
  const [markingId, setMarkingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const unreadCount = notifications.filter((n) => !n.is_read).length;
  const readCount = notifications.length - unreadCount;

  const handleMarkOneRead = async (id: string) => {
    if (markingId || markingAll) return;
    setMarkingId(id);
    setError(null);

    try {
      const res = await fetch('/api/v1/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mark_all: false,
          notification_ids: [id],
        }),
      });

      let json: ApiEnvelope | null = null;
      try {
        json = (await res.json()) as ApiEnvelope;
      } catch {
        json = null;
      }

      if (!res.ok) {
        throw new Error(json?.error?.message || 'Unable to mark notification as read.');
      }

      setNotifications((prev) =>
        prev.map((item) => (item.id === id ? { ...item, is_read: true } : item))
      );
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update notification.');
    } finally {
      setMarkingId(null);
    }
  };

  const handleMarkAllRead = async () => {
    if (markingAll || unreadCount === 0) return;
    setMarkingAll(true);
    setError(null);

    try {
      const res = await fetch('/api/v1/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mark_all: true }),
      });

      let json: ApiEnvelope | null = null;
      try {
        json = (await res.json()) as ApiEnvelope;
      } catch {
        json = null;
      }

      if (!res.ok) {
        throw new Error(json?.error?.message || 'Unable to mark all notifications as read.');
      }

      setNotifications((prev) => prev.map((item) => ({ ...item, is_read: true })));
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to mark all notifications as read.');
    } finally {
      setMarkingAll(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Responsive Metric Bento Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
        <GlassCard variant="subtle" padding="sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#4E5D55]">Total</p>
          <p className="mt-1 text-xl font-black text-[#17211D] sm:text-2xl">
            {notifications.length}
          </p>
        </GlassCard>
        <GlassCard variant="subtle" padding="sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#245B45]">Unread</p>
          <p className="mt-1 text-xl font-black text-[#245B45] sm:text-2xl">{unreadCount}</p>
        </GlassCard>
        <GlassCard variant="subtle" padding="sm">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#4E5D55]">Reviewed</p>
          <p className="mt-1 text-xl font-black text-[#17211D] sm:text-2xl">{readCount}</p>
        </GlassCard>
      </div>

      {error && (
        <GlassAlert tone="danger" icon={<AlertTriangleIcon size={16} />}>
          {error}
        </GlassAlert>
      )}

      {notifications.length === 0 ? (
        <GlassEmptyState
          icon={<BellIcon size={28} />}
          title="No notifications yet"
          description="You are all caught up! Updates regarding your animals, adoption applications, sightings, and rescues will appear here."
          action={
            <GlassLinkButton href="/feed" variant="primary" size="md">
              <span>Explore Community Feed</span>
              <ArrowRightIcon size={15} />
            </GlassLinkButton>
          }
        />
      ) : (
        <GlassCard variant="strong" padding="none" className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#245B45]/10 bg-white/45 px-4 py-3.5 sm:px-6">
            <div className="flex items-center gap-2 text-xs font-bold text-[#17211D]">
              <BellIcon size={15} className="text-[#245B45]" />
              <span>
                {unreadCount > 0 ? `${unreadCount} unread` : 'All caught up'}
              </span>
            </div>

            {unreadCount > 0 && (
              <GlassButton
                type="button"
                variant="glass"
                size="sm"
                disabled={markingAll || markingId !== null}
                onClick={handleMarkAllRead}
              >
                <CheckCircleIcon size={14} />
                <span>{markingAll ? 'Updating...' : 'Mark all read'}</span>
              </GlassButton>
            )}
          </div>

          <div className="divide-y divide-[#245B45]/10">
            {notifications.map((n) => {
              const { icon, accent } = getNotificationIcon(n.notification_type);
              const isBusy = markingId === n.id || markingAll;

              return (
                <div
                  key={n.id}
                  className={`flex flex-col gap-3 px-4 py-4 transition sm:flex-row sm:items-start sm:justify-between sm:gap-4 sm:px-6 ${
                    !n.is_read ? 'bg-[#245B45]/[0.055]' : 'hover:bg-white/50'
                  }`}
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3.5">
                    <span
                      className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${accent} text-white shadow-sm`}
                    >
                      {icon}
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-bold capitalize text-[#17211D] break-words">
                          {n.notification_type.replace(/_/g, ' ')}
                        </h3>
                        {!n.is_read ? (
                          <GlassBadge tone="forest" className="px-2 py-0.5 text-[10px]">
                            Unread
                          </GlassBadge>
                        ) : (
                          <GlassBadge tone="neutral" className="px-2 py-0.5 text-[10px]">
                            Read
                          </GlassBadge>
                        )}
                      </div>

                      {n.payload?.message && (
                        <p className="mt-1 text-xs leading-relaxed text-[#36453E] break-words">
                          {n.payload.message}
                        </p>
                      )}

                      <span className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-[#4E5D55]/85">
                        <ClockIcon size={11} className="shrink-0" />
                        <span>{formatBdDateTime(n.created_at)}</span>
                      </span>
                    </div>
                  </div>

                  {!n.is_read && (
                    <div className="flex items-center justify-end sm:shrink-0">
                      <GlassButton
                        type="button"
                        variant="glass"
                        size="sm"
                        disabled={isBusy}
                        onClick={() => handleMarkOneRead(n.id)}
                      >
                        <CheckCircleIcon size={13} />
                        <span>{markingId === n.id ? 'Saving...' : 'Mark as read'}</span>
                      </GlassButton>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </GlassCard>
      )}
    </div>
  );
}
