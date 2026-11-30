import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { formatBdDateTime } from '@kinnipaw/utils';
import { OFFICIAL_WILDLIFE_EMERGENCY_CONFIG } from '@kinnipaw/config';
import { createClient } from '@/lib/supabase/server';
import {
  GlassAlert,
  GlassBadge,
  GlassCard,
  GlassLinkButton,
  GlassPageContainer,
  type GlassTone,
} from '@/components/ui/liquid';
import {
  ActivityIcon,
  AlertTriangleIcon,
  ArrowLeftIcon,
  CalendarIcon,
  ClockIcon,
  FileTextIcon,
  LockIcon,
  LogInIcon,
  MapPinIcon,
  PawIcon,
  ShieldCheckIcon,
  StethoscopeIcon,
  UsersIcon,
} from '@/components/ui/icons';
import { RescueActions } from '@/components/features/RescueActions';

interface RescueCaseDetailPageProps {
  params: Promise<{ id: string }>;
}

interface ProfileSummary {
  id?: string;
  username?: string | null;
  display_name?: string | null;
}

interface SpeciesSummary {
  common_name?: string | null;
  name?: string | null;
  is_domestic?: boolean | null;
}

interface RescueAssignmentItem {
  id: string;
  assigned_to: string;
  assignment_status: string;
  assigned_at?: string | null;
  notes?: string | null;
  assigned_to_profile?: ProfileSummary | ProfileSummary[] | null;
}

interface RescueCaseDetail {
  id: string;
  reported_by: string;
  urgency: string;
  case_status: string;
  is_wildlife?: boolean | null;
  location_area_label: string;
  description: string;
  created_at: string;
  reporter?: ProfileSummary | ProfileSummary[] | null;
  species?: SpeciesSummary | SpeciesSummary[] | null;
  assignments?: RescueAssignmentItem[] | null;
}

interface RescueStatusEventRow {
  id: string;
  from_status?: string | null;
  to_status: string;
  changed_at: string;
  notes?: string | null;
  changed_by_profile?:
    | { display_name?: string | null }
    | { display_name?: string | null }[]
    | null;
}

function firstOf<T>(value: T | T[] | null | undefined): T | undefined {
  return Array.isArray(value) ? value[0] : value ?? undefined;
}

export default async function RescueCaseDetailPage({ params }: RescueCaseDetailPageProps) {
  const { id } = await params;
  const supabase = await createClient();

  const [authResult, rescueCaseResult, eventsResult] = await Promise.all([
    supabase.auth.getUser(),
    supabase
      .from('rescue_cases')
      .select(`
        id,
        reported_by,
        urgency,
        case_status,
        is_wildlife,
        location_area_label,
        description,
        created_at,
        reporter:profiles!rescue_cases_reported_by_fkey(id, username, display_name),
        species:species(common_name, name, is_domestic),
        assignments:rescue_assignments(
          id,
          assigned_to,
          assignment_status,
          assigned_at,
          notes,
          assigned_to_profile:profiles!rescue_assignments_assigned_to_fkey(id, display_name, username)
        )
      `)
      .eq('id', id)
      .single(),
    supabase
      .from('rescue_status_events')
      .select('id, from_status, to_status, changed_at, notes, changed_by_profile:profiles!changed_by(display_name)')
      .eq('rescue_case_id', id)
      .order('changed_at', { ascending: true })
      .limit(50),
  ]);

  const user = authResult.data.user;

  if (!user) {
    return (
      <GlassPageContainer size="narrow" className="space-y-6">
        <div>
          <Link href="/rescue" className="liquid-pill text-xs">
            <ArrowLeftIcon size={14} />
            <span>Back to Rescue Dashboard</span>
          </Link>
        </div>

        <GlassCard variant="warm" padding="lg" className="text-center space-y-4">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-[20px] bg-white/80 text-[#8C4328] border border-[#D98769]/30 shadow-inner">
            <LockIcon size={28} />
          </div>
          <h1 className="text-xl font-extrabold text-[#17211D]">
            Sign in to view rescue case details
          </h1>
          <p className="mx-auto max-w-md text-sm text-[#4E5D55] leading-relaxed">
            Rescue case details, status timelines, and volunteer coordination are protected by
            Row-Level Security and require an authenticated KINNIPAW account.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <GlassLinkButton href="/sign-in" variant="primary" size="md">
              <LogInIcon size={16} />
              <span>Sign In</span>
            </GlassLinkButton>
            <GlassLinkButton href="/rescue" variant="glass" size="md">
              <span>Back to Rescue</span>
            </GlassLinkButton>
          </div>
        </GlassCard>
      </GlassPageContainer>
    );
  }

  if (rescueCaseResult.error || !rescueCaseResult.data) {
    notFound();
  }

  const rescueCase = rescueCaseResult.data as unknown as RescueCaseDetail;
  const events = (eventsResult.data as unknown as RescueStatusEventRow[]) || [];
  const assignments = rescueCase.assignments || [];
  const reporter = firstOf(rescueCase.reporter);
  const species = firstOf(rescueCase.species);
  const speciesLabel = species?.common_name || species?.name || 'Animal';
  const isWildlife = Boolean(rescueCase.is_wildlife || species?.is_domestic === false);
  const isReporter = rescueCase.reported_by === user.id;
  const isAssignedResponder = assignments.some(
    (a) => a.assigned_to === user.id && a.assignment_status === 'active'
  );
  const reporterLabel = reporter?.display_name || reporter?.username || 'Community Member';
  const reporterInitial = reporterLabel.charAt(0).toUpperCase();

  const urgencyTone: GlassTone =
    rescueCase.urgency === 'critical'
      ? 'crimson'
      : rescueCase.urgency === 'high'
      ? 'terracotta'
      : 'amber';

  return (
    <GlassPageContainer className="space-y-6">
      {/* Top Navigation & Privacy Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/rescue" className="liquid-pill text-xs">
          <ArrowLeftIcon size={14} />
          <span>Back to Rescue Dashboard</span>
        </Link>
        <GlassBadge tone="sage" icon={<LockIcon size={12} />}>
          Coarse Location Privacy Protected
        </GlassBadge>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Case Info */}
        <div className="lg:col-span-2 space-y-6">
          <GlassCard variant="strong" padding="lg">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#245B45]/10 pb-4">
              <div className="flex flex-wrap items-center gap-2">
                <GlassBadge
                  tone={urgencyTone}
                  icon={<AlertTriangleIcon size={12} />}
                  className="uppercase tracking-wider"
                >
                  {rescueCase.urgency} Urgency
                </GlassBadge>
                <GlassBadge tone="neutral" icon={<PawIcon size={12} />}>
                  {speciesLabel}
                </GlassBadge>
              </div>
              <GlassBadge tone="forest" icon={<ActivityIcon size={12} />} className="capitalize">
                Status: {rescueCase.case_status.replace(/_/g, ' ')}
              </GlassBadge>
            </div>

            {isWildlife && (
              <GlassAlert
                tone="wildlife"
                icon={<ShieldCheckIcon size={19} className="text-emerald-300" />}
                title="Protected Wildlife Alert"
                className="mt-5"
              >
                This animal belongs to protected native wildlife. In compliance with the Wildlife
                (Conservation and Security) Act, 2026 (Act No. 86 of 2026), rescue coordination must
                involve authorized statutory authorities:{' '}
                {OFFICIAL_WILDLIFE_EMERGENCY_CONFIG.authority} (Hotlines:{' '}
                <strong className="text-white">
                  {OFFICIAL_WILDLIFE_EMERGENCY_CONFIG.hotlines[0]}
                </strong>{' '}
                /{' '}
                <strong className="text-white">
                  {OFFICIAL_WILDLIFE_EMERGENCY_CONFIG.hotlines[1]}
                </strong>
                , Helpline:{' '}
                <strong className="text-white">
                  {OFFICIAL_WILDLIFE_EMERGENCY_CONFIG.nationalHelpline}
                </strong>
                ). Source: {OFFICIAL_WILDLIFE_EMERGENCY_CONFIG.sourceUrl} (Verified{' '}
                {OFFICIAL_WILDLIFE_EMERGENCY_CONFIG.lastVerifiedDate}).
              </GlassAlert>
            )}

            <h1 className="mt-5 text-2xl sm:text-3xl font-black tracking-tight text-[#17211D] break-words">
              Rescue Case: {speciesLabel} at {rescueCase.location_area_label}
            </h1>

            <div className="mt-4 flex flex-wrap gap-2.5 text-xs">
              <span className="liquid-glass-subtle inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[#17211D]">
                <MapPinIcon size={14} className="text-[#DC2626] shrink-0" />
                <span>
                  Location:{' '}
                  <strong className="break-words">{rescueCase.location_area_label}</strong>
                </span>
              </span>
              <span className="liquid-glass-subtle inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[#17211D]">
                <CalendarIcon size={14} className="text-[#245B45] shrink-0" />
                <span>
                  Reported: <strong>{formatBdDateTime(rescueCase.created_at)}</strong>
                </span>
              </span>
            </div>

            <div className="mt-6 border-t border-[#245B45]/10 pt-6">
              <h2 className="flex items-center gap-2 text-sm font-bold text-[#17211D]">
                <FileTextIcon size={16} className="text-[#245B45] shrink-0" />
                <span>Reported Situation &amp; Condition</span>
              </h2>
              <p className="mt-2.5 text-sm text-[#4E5D55] leading-relaxed whitespace-pre-line break-words">
                {rescueCase.description}
              </p>
            </div>

            <div className="mt-6 flex items-center gap-3 rounded-2xl liquid-glass-subtle p-4 text-xs text-[#4E5D55]">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#2E7358] to-[#173D2E] text-xs font-bold text-white shadow-sm">
                {reporterInitial}
              </span>
              <div className="min-w-0">
                <p className="truncate text-[#17211D]">
                  Reported by <strong>{reporterLabel}</strong>
                </p>
                <p className="text-[11px] text-[#4E5D55]">
                  Coarse area displayed publicly to protect community privacy.
                </p>
              </div>
            </div>
          </GlassCard>

          {/* Case Status Events Timeline */}
          <GlassCard padding="lg">
            <h2 className="flex items-center gap-2 text-lg font-bold text-[#17211D]">
              <ClockIcon size={19} className="text-[#245B45] shrink-0" />
              <span>Rescue Coordination Timeline ({events.length})</span>
            </h2>

            {events.length === 0 ? (
              <div className="mt-5 rounded-2xl liquid-glass-subtle border-dashed border-[#245B45]/20 p-6 text-center text-xs text-[#4E5D55]">
                No status updates recorded yet.
              </div>
            ) : (
              <div className="mt-6 ml-2 space-y-4 border-l-2 border-[#245B45]/30 pl-5">
                {events.map((ev) => {
                  const changedBy = firstOf(ev.changed_by_profile);
                  return (
                    <div key={ev.id} className="relative">
                      <span
                        aria-hidden="true"
                        className="absolute -left-[27px] top-4 h-3 w-3 rounded-full bg-[#245B45] ring-4 ring-[#245B45]/15"
                      />
                      <div className="rounded-2xl liquid-glass-subtle p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="font-bold text-[#17211D] capitalize">
                            Status updated to: {ev.to_status.replace(/_/g, ' ')}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[#4E5D55]">
                            <ClockIcon size={12} className="text-[#66856C] shrink-0" />
                            <span>{formatBdDateTime(ev.changed_at)}</span>
                          </span>
                        </div>
                        {ev.notes && (
                          <p className="mt-2 text-xs text-[#4E5D55] leading-relaxed break-words">
                            {ev.notes}
                          </p>
                        )}
                        <p className="mt-2 text-[11px] font-medium text-[#66856C]">
                          by {changedBy?.display_name || 'Member'}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </GlassCard>
        </div>

        {/* Sidebar / Assigned Responders & Interactive Actions */}
        <div className="space-y-6">
          <GlassCard padding="md">
            <h2 className="flex items-center gap-2 text-base font-bold text-[#17211D]">
              <UsersIcon size={17} className="text-[#245B45] shrink-0" />
              <span>Assigned Volunteers ({assignments.length})</span>
            </h2>

            {assignments.length === 0 ? (
              <p className="mt-3 text-xs text-[#4E5D55]">
                {isWildlife
                  ? 'Protected wildlife cases must be coordinated with statutory Forest Department teams.'
                  : 'No volunteers are currently assigned to this case.'}
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {assignments.map((a) => {
                  const responder = firstOf(a.assigned_to_profile);
                  return (
                    <div key={a.id} className="rounded-2xl liquid-glass-subtle p-3.5 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-[#17211D] break-words">
                          {responder?.display_name || 'Responder'}
                        </span>
                        <GlassBadge tone="emerald" className="capitalize">
                          {a.assignment_status}
                        </GlassBadge>
                      </div>
                      {a.notes && (
                        <p className="mt-2 text-[#4E5D55] leading-relaxed break-words">
                          {a.notes}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            <RescueActions
              caseId={rescueCase.id}
              caseStatus={rescueCase.case_status}
              isWildlife={isWildlife}
              isAuthenticated={Boolean(user)}
              isReporter={isReporter}
              isAssignedResponder={isAssignedResponder}
            />
          </GlassCard>

          <GlassAlert
            tone="danger"
            icon={<StethoscopeIcon size={18} className="text-[#DC2626]" />}
            title="Urgent First Aid Guidance"
          >
            Do not attempt invasive procedures. Secure the animal in a quiet, ventilated carrier
            away from traffic and crowd stress. Transport immediately to an accredited veterinary
            clinic.
          </GlassAlert>
        </div>
      </div>
    </GlassPageContainer>
  );
}
