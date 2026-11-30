import React from 'react';
import Link from 'next/link';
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
  AlertTriangleIcon,
  ArrowLeftIcon,
  CheckCircleIcon,
  ClockIcon,
  FileTextIcon,
  HomeIcon,
  LockIcon,
  LogInIcon,
  ShieldCheckIcon,
} from '@/components/ui/icons';
import { ReportActionButtons } from './ReportActionButtons';

interface AdminReportsPageProps {
  searchParams: Promise<{ status?: string }>;
}

interface ReporterProfile {
  username: string | null;
  display_name: string | null;
}

interface ContentReportRow {
  id: string;
  reason: string;
  details: string | null;
  report_status: string;
  created_at: string;
  reviewed_at: string | null;
  post_id: string | null;
  comment_id: string | null;
  profile_id: string | null;
  listing_id: string | null;
  rescue_case_id: string | null;
  lost_found_post_id: string | null;
  reporter: ReporterProfile | ReporterProfile[] | null;
}

const VALID_REPORT_STATUSES = new Set([
  'pending',
  'under_review',
  'resolved',
  'dismissed',
  'all',
]);

export default async function AdminReportsQueuePage({ searchParams }: AdminReportsPageProps) {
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
            Moderation Access Restricted
          </GlassBadge>
          <h1 className="text-xl font-extrabold text-[#17211D]">
            {staff ? 'Permission Denied' : 'Staff Sign-In Required'}
          </h1>
          <p className="mx-auto max-w-md text-sm text-[#4E5D55] leading-relaxed">
            {staff
              ? 'Only authorized KINNIPAW moderators and administrators can review community safety reports.'
              : 'Sign in with a verified staff account to access the Content Moderation Queue.'}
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

  const { status: rawStatus } = await searchParams;
  const status = rawStatus && VALID_REPORT_STATUSES.has(rawStatus) ? rawStatus : 'pending';

  let query = supabase
    .from('content_reports')
    .select(`
      id,
      reason,
      details,
      report_status,
      created_at,
      reviewed_at,
      post_id,
      comment_id,
      profile_id,
      listing_id,
      rescue_case_id,
      lost_found_post_id,
      reporter:profiles!reporter_id(username, display_name)
    `)
    .order('created_at', { ascending: false })
    .limit(50);

  if (status !== 'all') {
    query = query.eq('report_status', status);
  }

  const { data: reports, error } = await query;
  const items = (reports as ContentReportRow[] | null) || [];

  const statusFilters = [
    { label: 'Pending Review', value: 'pending', danger: true },
    { label: 'Under Investigation', value: 'under_review', danger: false },
    { label: 'Resolved', value: 'resolved', danger: false },
    { label: 'Dismissed', value: 'dismissed', danger: false },
    { label: 'All Reports', value: 'all', danger: false },
  ];

  return (
    <GlassPageContainer className="space-y-6">
      <GlassHero
        eyebrow={
          <GlassBadge tone="dark" icon={<ShieldCheckIcon size={13} />}>
            Moderation Review Queue
          </GlassBadge>
        }
        title="Content Moderation Queue"
        description="Human-in-the-loop review for animal welfare reports, Wildlife Act 2026 compliance, and community safety."
        actions={
          <>
            <GlassLinkButton href="/admin" variant="glass" size="sm">
              <ArrowLeftIcon size={15} />
              <span>Back to Operations</span>
            </GlassLinkButton>
            <GlassLinkButton href="/admin/audit-logs" variant="glass" size="sm">
              <FileTextIcon size={15} />
              <span>Audit Logs</span>
            </GlassLinkButton>
          </>
        }
      />

      {/* Filter Pill Bar */}
      <GlassCard
        variant="subtle"
        padding="sm"
        className="flex flex-wrap items-center justify-between gap-3"
      >
        <div className="flex flex-wrap items-center gap-2">
          {statusFilters.map((filter) => {
            const active = status === filter.value;
            const activeClass = filter.danger ? 'liquid-pill-danger' : 'liquid-pill-active';
            return (
              <Link
                key={filter.value}
                href={`/admin/reports?status=${filter.value}`}
                className={`liquid-pill ${active ? activeClass : ''}`}
              >
                {filter.label}
              </Link>
            );
          })}
        </div>

        <GlassBadge tone="neutral">
          {items.length} {items.length === 1 ? 'Report' : 'Reports'}
        </GlassBadge>
      </GlassCard>

      {error && (
        <GlassAlert
          tone="danger"
          icon={<AlertTriangleIcon size={17} />}
          title="Unable to load moderation queue"
        >
          Could not fetch content reports right now. Please refresh and try again.
        </GlassAlert>
      )}

      {!error && items.length === 0 ? (
        <GlassEmptyState
          icon={<CheckCircleIcon size={28} />}
          title="Queue is clear"
          description={`No reports currently matching the filter "${status.replace(/_/g, ' ')}".`}
        />
      ) : (
        !error && (
          <GlassCard variant="strong" padding="none" className="overflow-hidden">
            <div className="divide-y divide-[#245B45]/10">
              {items.map((r) => {
                const reporterObj = Array.isArray(r.reporter) ? r.reporter[0] : r.reporter;
                const isCritical =
                  r.reason === 'animal_cruelty' || r.reason === 'illegal_trade';
                const isFinalized =
                  r.report_status === 'resolved' || r.report_status === 'dismissed';
                const statusTone =
                  r.report_status === 'resolved'
                    ? 'emerald'
                    : r.report_status === 'under_review'
                    ? 'amber'
                    : r.report_status === 'dismissed'
                    ? 'neutral'
                    : 'crimson';

                return (
                  <div
                    key={r.id}
                    className="flex flex-col justify-between gap-4 p-5 transition hover:bg-white/50 lg:flex-row lg:items-start sm:p-6"
                  >
                    <div className="min-w-0 flex-1 space-y-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <GlassBadge
                          tone={isCritical ? 'crimson' : 'amber'}
                          icon={
                            isCritical ? (
                              <AlertTriangleIcon size={12} />
                            ) : (
                              <ShieldCheckIcon size={12} />
                            )
                          }
                          className="uppercase tracking-wider text-[11px]"
                        >
                          {r.reason.replace(/_/g, ' ')}
                        </GlassBadge>

                        <GlassBadge tone={statusTone} className="capitalize">
                          Status: {r.report_status.replace(/_/g, ' ')}
                        </GlassBadge>

                        <span className="inline-flex items-center gap-1 text-xs text-[#4E5D55]">
                          <ClockIcon size={12} className="shrink-0" />
                          <span>{formatBdDateTime(r.created_at)}</span>
                        </span>
                      </div>

                      <p className="text-sm font-medium leading-relaxed text-[#17211D] break-words">
                        {r.details || 'No additional details provided by reporter.'}
                      </p>

                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#4E5D55]">
                        <span className="rounded-full border border-[#245B45]/12 bg-white/65 px-2.5 py-0.5">
                          Reporter:{' '}
                          <strong className="text-[#17211D]">
                            @{reporterObj?.username || 'member'}
                          </strong>
                        </span>
                        {r.post_id && (
                          <span className="rounded-full border border-[#245B45]/12 bg-white/65 px-2.5 py-0.5 font-mono text-[11px]">
                            Target: Post ({r.post_id.slice(0, 8)}...)
                          </span>
                        )}
                        {r.listing_id && (
                          <span className="rounded-full border border-[#245B45]/12 bg-white/65 px-2.5 py-0.5 font-mono text-[11px]">
                            Target: Adoption Listing ({r.listing_id.slice(0, 8)}...)
                          </span>
                        )}
                        {r.rescue_case_id && (
                          <span className="rounded-full border border-[#245B45]/12 bg-white/65 px-2.5 py-0.5 font-mono text-[11px]">
                            Target: Rescue Case ({r.rescue_case_id.slice(0, 8)}...)
                          </span>
                        )}
                        {r.lost_found_post_id && (
                          <span className="rounded-full border border-[#245B45]/12 bg-white/65 px-2.5 py-0.5 font-mono text-[11px]">
                            Target: Lost/Found ({r.lost_found_post_id.slice(0, 8)}...)
                          </span>
                        )}
                        {r.comment_id && (
                          <span className="rounded-full border border-[#245B45]/12 bg-white/65 px-2.5 py-0.5 font-mono text-[11px]">
                            Target: Comment ({r.comment_id.slice(0, 8)}...)
                          </span>
                        )}
                        {r.profile_id && (
                          <span className="rounded-full border border-[#245B45]/12 bg-white/65 px-2.5 py-0.5 font-mono text-[11px]">
                            Target: Profile ({r.profile_id.slice(0, 8)}...)
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="w-full lg:w-80 shrink-0">
                      {isFinalized ? (
                        <div className="rounded-2xl liquid-glass-subtle px-3.5 py-2.5 text-xs text-[#4E5D55]">
                          <p className="font-semibold text-[#17211D] capitalize">
                            Finalized: {r.report_status}
                          </p>
                          {r.reviewed_at && (
                            <p className="mt-0.5 text-[11px]">
                              Reviewed {formatBdDateTime(r.reviewed_at)}
                            </p>
                          )}
                        </div>
                      ) : (
                        <ReportActionButtons
                          reportId={r.id}
                          canDeleteContent={Boolean(r.post_id || r.comment_id)}
                          canSuspendUser={Boolean(r.profile_id || r.post_id || r.comment_id)}
                        />
                      )}
                    </div>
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
