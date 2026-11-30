import React from 'react';
import { formatBdDateTime } from '@kinnipaw/utils';
import { createClient } from '@/lib/supabase/server';
import { getStaffContext } from '@/lib/auth/guards';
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
  ActivityIcon,
  AlertTriangleIcon,
  ArrowLeftIcon,
  ClockIcon,
  FileTextIcon,
  HomeIcon,
  LockIcon,
  LogInIcon,
  ShieldCheckIcon,
} from '@/components/ui/icons';

interface ActorProfile {
  username: string | null;
  display_name: string | null;
}

interface AuditLogRow {
  id: string;
  action: string;
  subject_type: string | null;
  subject_id: string | null;
  payload: Record<string, unknown> | null;
  created_at: string;
  actor: ActorProfile | ActorProfile[] | null;
}

export default async function AdminAuditLogsPage() {
  const supabase = await createClient();
  const staff = await getStaffContext(supabase);

  if (!staff || !staff.isStaff) {
    return (
      <GlassPageContainer size="narrow" className="py-8 sm:py-14">
        <GlassCard variant="strong" padding="lg" className="text-center space-y-4">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-[20px] bg-gradient-to-br from-red-50 to-white/90 text-[#DC2626] border border-red-200/70 shadow-inner">
            <LockIcon size={28} />
          </div>
          <GlassBadge tone="crimson" icon={<ShieldCheckIcon size={12} />}>
            Audit Trail Restricted
          </GlassBadge>
          <h1 className="text-xl font-extrabold text-[#17211D]">
            {staff ? 'Permission Denied' : 'Staff Sign-In Required'}
          </h1>
          <p className="mx-auto max-w-md text-sm text-[#4E5D55] leading-relaxed">
            {staff
              ? 'Only authorized KINNIPAW moderators and administrators may inspect the immutable security audit trail.'
              : 'Sign in with an authorized staff account to view Platform Audit Logs.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            {!staff && (
              <GlassLinkButton href="/sign-in" variant="primary" size="md">
                <LogInIcon size={16} />
                <span>Sign In</span>
              </GlassLinkButton>
            )}
            <GlassLinkButton href="/" variant={staff ? 'primary' : 'glass'} size="md">
              <HomeIcon size={16} />
              <span>Return Home</span>
            </GlassLinkButton>
          </div>
        </GlassCard>
      </GlassPageContainer>
    );
  }

  const { data: logs, error } = await supabase
    .from('audit_logs')
    .select(`
      id,
      action,
      subject_type,
      subject_id,
      payload,
      created_at,
      actor:profiles!actor_id(username, display_name)
    `)
    .order('created_at', { ascending: false })
    .limit(50);

  const items = (logs as AuditLogRow[] | null) || [];
  const latestTimestamp = items[0]?.created_at
    ? formatBdDateTime(items[0].created_at)
    : 'No entries yet';

  return (
    <GlassPageContainer className="space-y-6">
      <GlassHero
        eyebrow={
          <GlassBadge tone="dark" icon={<LockIcon size={13} />}>
            Immutable Platform Audit Log
          </GlassBadge>
        }
        title="Security & Moderation Audit Trail"
        description="Append-only immutable record of administrative actions, moderation resolutions, and account restrictions."
        actions={
          <>
            <GlassLinkButton href="/admin" variant="glass" size="sm">
              <ArrowLeftIcon size={15} />
              <span>Back to Operations</span>
            </GlassLinkButton>
            <GlassLinkButton href="/admin/reports" variant="glass" size="sm">
              <ShieldCheckIcon size={15} />
              <span>Moderation Queue</span>
            </GlassLinkButton>
          </>
        }
      />

      {/* Audit Summary Bento Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <GlassCard variant="subtle" padding="sm" className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#4E5D55]">
              Entries Loaded
            </p>
            <p className="mt-1 text-2xl font-black text-[#17211D]">{items.length}</p>
          </div>
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#2D6F55] to-[#1B4736] text-white shadow-sm">
            <FileTextIcon size={18} />
          </span>
        </GlassCard>

        <GlassCard variant="subtle" padding="sm" className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#4E5D55]">
              Ledger Policy
            </p>
            <p className="mt-1 text-sm font-extrabold text-[#245B45]">Append-Only Immutable</p>
          </div>
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#66856C] to-[#245B45] text-white shadow-sm">
            <LockIcon size={18} />
          </span>
        </GlassCard>

        <GlassCard variant="subtle" padding="sm" className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#4E5D55]">
              Latest Activity
            </p>
            <p className="mt-1 truncate text-xs font-bold text-[#17211D]">{latestTimestamp}</p>
          </div>
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#D98769] to-[#B86548] text-white shadow-sm">
            <ActivityIcon size={18} />
          </span>
        </GlassCard>
      </div>

      {error && (
        <GlassAlert
          tone="danger"
          icon={<AlertTriangleIcon size={17} />}
          title="Unable to load audit logs"
        >
          Could not fetch platform audit records right now. Please refresh and try again.
        </GlassAlert>
      )}

      {!error && items.length === 0 ? (
        <GlassEmptyState
          icon={<FileTextIcon size={28} />}
          title="No audit logs recorded yet"
          description="Audit logs will be permanently captured when staff take administrative or moderation actions."
        />
      ) : (
        !error && (
          <GlassCard variant="strong" padding="none" className="overflow-hidden">
            <div className="divide-y divide-[#245B45]/10">
              {items.map((log) => {
                const actorObj = Array.isArray(log.actor) ? log.actor[0] : log.actor;

                return (
                  <div
                    key={log.id}
                    className="flex flex-col justify-between gap-3.5 p-5 transition hover:bg-white/50 md:flex-row md:items-start sm:p-6"
                  >
                    <div className="min-w-0 flex-1 space-y-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <GlassBadge tone="forest" className="font-mono text-[11px]">
                          {log.action}
                        </GlassBadge>
                        <span className="rounded-full border border-[#245B45]/12 bg-white/65 px-2.5 py-0.5 font-mono text-[11px] text-[#4E5D55]">
                          Target: {log.subject_type || 'System'} (
                          {log.subject_id?.slice(0, 8) || 'N/A'})
                        </span>
                      </div>

                      <p className="text-xs text-[#4E5D55]">
                        Actor:{' '}
                        <strong className="font-bold text-[#17211D]">
                          @{actorObj?.username || 'system'}
                        </strong>
                      </p>

                      {log.payload && (
                        <div className="overflow-x-auto rounded-2xl border border-[#245B45]/12 bg-[#17211D]/[0.045] p-3">
                          <pre className="text-[11px] font-mono leading-relaxed text-[#252A27]">
                            {JSON.stringify(log.payload, null, 2)}
                          </pre>
                        </div>
                      )}
                    </div>

                    <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-xs text-[#4E5D55]">
                      <ClockIcon size={12} className="shrink-0" />
                      <span>{formatBdDateTime(log.created_at)}</span>
                    </span>
                  </div>
                );
              })}
            </div>
          </GlassCard>
        )
      )}
    </GlassPageContainer>
  );
}
