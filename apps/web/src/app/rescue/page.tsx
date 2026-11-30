import React from 'react';
import Link from 'next/link';
import { formatBdDate } from '@kinnipaw/utils';
import { OFFICIAL_WILDLIFE_EMERGENCY_CONFIG } from '@kinnipaw/config';
import { createClient } from '@/lib/supabase/server';
import {
  GlassAlert,
  GlassBadge,
  GlassCard,
  GlassEmptyState,
  GlassHero,
  GlassLinkButton,
  GlassPageContainer,
  type GlassTone,
} from '@/components/ui/liquid';
import {
  AlertTriangleIcon,
  ArrowRightIcon,
  CalendarIcon,
  LockIcon,
  LogInIcon,
  MapPinIcon,
  ShieldCheckIcon,
  SirenIcon,
  UsersIcon,
} from '@/components/ui/icons';

interface RescuePageProps {
  searchParams: Promise<{ status?: string; urgency?: string }>;
}

interface SpeciesRel {
  common_name?: string | null;
  name?: string | null;
  is_domestic?: boolean | null;
}

interface RescueAssignmentRel {
  id: string;
  assigned_to_profile?:
    | { display_name?: string | null }
    | { display_name?: string | null }[]
    | null;
}

interface RescueCaseRow {
  id: string;
  description: string;
  location_area_label: string;
  case_status: string;
  urgency: string;
  is_wildlife?: boolean | null;
  created_at: string;
  species?: SpeciesRel | SpeciesRel[] | null;
  assignments?: RescueAssignmentRel[] | null;
}

const VALID_STATUSES = new Set(['open', 'assigned', 'in_progress', 'resolved', 'closed', 'all']);
const VALID_URGENCIES = new Set(['low', 'medium', 'high', 'critical']);

export default async function RescueCoordinationPage({ searchParams }: RescuePageProps) {
  const { status: rawStatus, urgency: rawUrgency } = await searchParams;
  const status = rawStatus && VALID_STATUSES.has(rawStatus) ? rawStatus : 'open';
  const urgency = rawUrgency && VALID_URGENCIES.has(rawUrgency) ? rawUrgency : undefined;

  const supabase = await createClient();

  let query = supabase
    .from('rescue_cases')
    .select(`
      id,
      description,
      location_area_label,
      case_status,
      urgency,
      is_wildlife,
      created_at,
      reporter:profiles!rescue_cases_reported_by_fkey(display_name, city, area_label),
      species:species(common_name, name, is_domestic),
      assignments:rescue_assignments(id, assigned_to_profile:profiles!rescue_assignments_assigned_to_fkey(display_name))
    `)
    .order('created_at', { ascending: false })
    .limit(36);

  if (status !== 'all') {
    query = query.eq('case_status', status);
  }

  if (urgency) {
    query = query.eq('urgency', urgency);
  }

  const [authResult, casesResult] = await Promise.all([supabase.auth.getUser(), query]);

  const user = authResult.data.user;
  const casesError = casesResult.error;
  const items = (casesResult.data as unknown as RescueCaseRow[]) || [];

  return (
    <GlassPageContainer className="space-y-6 sm:space-y-8">
      {/* Emergency Liquid Glass Hero */}
      <GlassHero
        tone="emergency"
        eyebrow={
          <GlassBadge tone="dark" icon={<SirenIcon size={13} className="text-red-300" />}>
            Community Emergency Network
          </GlassBadge>
        }
        title="Animal Rescue Coordination"
        description="Coordinate volunteers, rescuers, and veterinary clinics for injured, abandoned, or distressed animals across Bangladesh."
        actions={
          <GlassLinkButton href="/rescue/new" variant="danger" size="md">
            <SirenIcon size={16} />
            <span>Report Distress / Rescue</span>
          </GlassLinkButton>
        }
      />

      {/* Statutory Wildlife Rescue Protocol Banner */}
      <GlassAlert
        tone="wildlife"
        icon={<ShieldCheckIcon size={19} className="text-emerald-300" />}
        title="Wildlife Rescue Protocol"
      >
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
          <p className="text-xs leading-relaxed text-emerald-50/90">
            Under the Wildlife (Conservation and Security) Act, 2026 (Act No. 86 of 2026), wild or
            endangered fauna must be reported directly to the{' '}
            {OFFICIAL_WILDLIFE_EMERGENCY_CONFIG.authority} /{' '}
            {OFFICIAL_WILDLIFE_EMERGENCY_CONFIG.department}. Hotlines:{' '}
            <strong className="text-white">{OFFICIAL_WILDLIFE_EMERGENCY_CONFIG.hotlines[0]}</strong>{' '}
            /{' '}
            <strong className="text-white">{OFFICIAL_WILDLIFE_EMERGENCY_CONFIG.hotlines[1]}</strong>{' '}
            | Helpline:{' '}
            <strong className="text-white">
              {OFFICIAL_WILDLIFE_EMERGENCY_CONFIG.nationalHelpline}
            </strong>
          </p>
          <span className="text-[11px] text-emerald-300/90 lg:text-right lg:shrink-0">
            Source: {OFFICIAL_WILDLIFE_EMERGENCY_CONFIG.sourceUrl} (Verified{' '}
            {OFFICIAL_WILDLIFE_EMERGENCY_CONFIG.lastVerifiedDate}) • Independent community directory
          </span>
        </div>
      </GlassAlert>

      {/* Status Filters & Privacy Indicator */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="flex flex-wrap items-center gap-2"
          role="navigation"
          aria-label="Rescue case status filter"
        >
          <Link
            href="/rescue?status=open"
            className={`liquid-pill ${status === 'open' ? 'liquid-pill-danger' : ''}`}
          >
            <SirenIcon size={14} />
            <span>Open Emergencies</span>
          </Link>
          <Link
            href="/rescue?status=assigned"
            className={`liquid-pill ${status === 'assigned' ? 'liquid-pill-active' : ''}`}
          >
            <UsersIcon size={14} />
            <span>Assigned / Responding</span>
          </Link>
          <Link
            href="/rescue?status=all"
            className={`liquid-pill ${status === 'all' ? 'liquid-pill-active' : ''}`}
          >
            <span>All Cases</span>
          </Link>
        </div>

        <GlassBadge tone="sage" icon={<LockIcon size={12} />}>
          Coarse Location Labels Only
        </GlassBadge>
      </div>

      {/* Signed-out Warm Liquid Glass Prompt (rescue_cases RLS requires authentication) */}
      {!user && items.length === 0 ? (
        <GlassCard variant="warm" padding="lg" className="text-center space-y-4">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-[20px] bg-white/80 text-[#8C4328] border border-[#D98769]/30 shadow-inner">
            <LockIcon size={28} />
          </div>
          <h2 className="text-lg font-extrabold text-[#17211D]">
            Sign in to view &amp; coordinate live rescue cases
          </h2>
          <p className="mx-auto max-w-md text-sm text-[#4E5D55] leading-relaxed">
            To protect injured animals and community reporters from misuse, active rescue dispatch
            cases are restricted to verified signed-in KINNIPAW members.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <GlassLinkButton href="/sign-in" variant="primary" size="md">
              <LogInIcon size={16} />
              <span>Sign In to View Rescue Dispatch</span>
            </GlassLinkButton>
            <GlassLinkButton href="/sign-up" variant="glass" size="md">
              <span>Create Account</span>
            </GlassLinkButton>
          </div>
        </GlassCard>
      ) : casesError ? (
        <GlassAlert
          tone="danger"
          icon={<AlertTriangleIcon size={17} />}
          title="Unable to load rescue cases"
        >
          We encountered a temporary error loading rescue dispatches. Please refresh or try again
          shortly.
        </GlassAlert>
      ) : items.length === 0 ? (
        <GlassEmptyState
          icon={<SirenIcon size={28} />}
          title="No active rescue cases in this category"
          description="There are currently no distress cases requiring immediate response in this filter."
          action={
            <GlassLinkButton href="/rescue/new" variant="danger" size="md">
              <SirenIcon size={16} />
              <span>Report Distress / Rescue</span>
            </GlassLinkButton>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((c) => {
            const sp = Array.isArray(c.species) ? c.species[0] : c.species;
            const speciesLabel = sp?.common_name || sp?.name || 'Animal';
            const urgencyTone: GlassTone =
              c.urgency === 'critical'
                ? 'crimson'
                : c.urgency === 'high'
                ? 'terracotta'
                : 'amber';

            return (
              <GlassCard
                key={c.id}
                interactive
                variant={c.urgency === 'critical' ? 'danger' : 'default'}
                className="flex h-full flex-col"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <GlassBadge
                    tone={urgencyTone}
                    icon={<AlertTriangleIcon size={12} />}
                    className="uppercase tracking-wider"
                  >
                    {c.urgency} Urgency
                  </GlassBadge>
                  <GlassBadge tone="neutral" className="capitalize">
                    {c.case_status.replace(/_/g, ' ')}
                  </GlassBadge>
                </div>

                {c.is_wildlife && (
                  <div className="mt-2.5">
                    <GlassBadge tone="forest" icon={<ShieldCheckIcon size={12} />}>
                      Protected Wildlife Protocol
                    </GlassBadge>
                  </div>
                )}

                <h2 className="mt-3.5 text-lg font-bold text-[#17211D] leading-snug break-words">
                  {speciesLabel} Distress Call
                </h2>

                <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[#4E5D55]">
                  <span className="inline-flex items-center gap-1.5 min-w-0">
                    <MapPinIcon size={14} className="text-[#DC2626] shrink-0" />
                    <span className="break-words">{c.location_area_label}</span>
                  </span>
                  <span className="inline-flex items-center gap-1 font-medium">
                    <CalendarIcon size={12} className="text-[#66856C] shrink-0" />
                    <span>{formatBdDate(c.created_at)}</span>
                  </span>
                </div>

                <p className="mt-3 line-clamp-3 text-sm text-[#4E5D55] leading-relaxed break-words">
                  {c.description}
                </p>

                <div className="mt-auto pt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#245B45]/10">
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4E5D55]">
                    <UsersIcon size={13} className="text-[#245B45] shrink-0" />
                    <span>
                      {c.is_wildlife
                        ? 'Statutory routing'
                        : c.assignments?.length
                        ? 'Volunteer assigned'
                        : 'Needs responder'}
                    </span>
                  </span>
                  <GlassLinkButton href={`/rescue/${c.id}`} variant="primary" size="sm">
                    <span>Respond &amp; Coordinate</span>
                    <ArrowRightIcon size={14} />
                  </GlassLinkButton>
                </div>
              </GlassCard>
            );
          })}
        </div>
      )}
    </GlassPageContainer>
  );
}
