import React from 'react';
import { createClient } from '@/lib/supabase/server';
import {
  GlassAlert,
  GlassBadge,
  GlassCard,
  GlassHero,
  GlassLinkButton,
  GlassPageContainer,
} from '@/components/ui/liquid';
import {
  AlertTriangleIcon,
  BellIcon,
  CompassIcon,
  LockIcon,
  LogInIcon,
  MessageCircleIcon,
} from '@/components/ui/icons';
import {
  NotificationsClient,
  type NotificationItem,
} from '@/components/features/NotificationsClient';

export default async function NotificationsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let notifications: NotificationItem[] = [];
  let loadError = false;

  if (user) {
    const { data, error } = await supabase
      .from('notifications')
      .select('id, notification_type, payload, is_read, created_at')
      .eq('recipient_id', user.id)
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) {
      loadError = true;
    } else {
      notifications = (data as NotificationItem[] | null) || [];
    }
  }

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    <GlassPageContainer size="medium" className="space-y-6">
      <GlassHero
        eyebrow={
          <GlassBadge tone="dark" icon={<BellIcon size={13} />}>
            {user && unreadCount > 0 ? `${unreadCount} Unread Updates` : 'Activity Center'}
          </GlassBadge>
        }
        title="Notifications"
        description="Stay updated on your adoption applications, sightings, and rescue cases."
        actions={
          <>
            <GlassLinkButton href="/feed" variant="glass" size="sm">
              <CompassIcon size={15} />
              <span>Feed</span>
            </GlassLinkButton>
            <GlassLinkButton href="/messages" variant="glass" size="sm">
              <MessageCircleIcon size={15} />
              <span>Messages</span>
            </GlassLinkButton>
          </>
        }
      />

      {!user ? (
        <GlassCard variant="warm" padding="lg" className="text-center space-y-4">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-[20px] bg-white/80 text-[#8C4328] border border-[#D98769]/30 shadow-inner">
            <LockIcon size={28} />
          </div>
          <h2 className="text-lg font-extrabold text-[#17211D]">
            Sign in to view your notifications
          </h2>
          <p className="mx-auto max-w-md text-sm text-[#4E5D55] leading-relaxed">
            Personal notifications about your animals, adoption requests, rescue dispatches, and
            lost-and-found sightings are private to your account.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <GlassLinkButton href="/sign-in" variant="primary" size="md">
              <LogInIcon size={16} />
              <span>Sign In</span>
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
          title="Unable to load notifications"
        >
          We could not retrieve your notifications right now. Please refresh and try again.
        </GlassAlert>
      ) : (
        <NotificationsClient initialNotifications={notifications} />
      )}
    </GlassPageContainer>
  );
}
