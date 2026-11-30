import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { formatBdDate } from '@kinnipaw/utils';
import { createClient } from '@/lib/supabase/server';
import {
  GlassAlert,
  GlassBadge,
  GlassCard,
  GlassPageContainer,
} from '@/components/ui/liquid';
import {
  ActivityIcon,
  AlertTriangleIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  CalendarIcon,
  CheckCircleIcon,
  CompassIcon,
  FileTextIcon,
  LockIcon,
  MapPinIcon,
  PawIcon,
  ShieldCheckIcon,
  SparklesIcon,
} from '@/components/ui/icons';
import {
  LostFoundActions,
  LostFoundMatchButtons,
} from '@/components/features/LostFoundActions';

interface LostFoundDetailProps {
  params: Promise<{ id: string }>;
}

interface ReporterSummary {
  id?: string;
  username?: string | null;
  display_name?: string | null;
  avatar_path?: string | null;
}

interface SpeciesSummary {
  common_name?: string | null;
  name?: string | null;
}

interface AnimalSummary {
  name?: string | null;
  sex?: string | null;
  breeds?: { name?: string | null } | { name?: string | null }[] | null;
}

interface LostFoundPostDetail {
  id: string;
  reporter_id: string;
  report_type: string;
  status: string;
  description: string;
  last_seen_area_label?: string | null;
  incident_date: string;
  created_at: string;
  reporter?: ReporterSummary | ReporterSummary[] | null;
  species?: SpeciesSummary | SpeciesSummary[] | null;
  animal?: AnimalSummary | AnimalSummary[] | null;
}

interface SightingRow {
  id: string;
  sighting_area_label?: string | null;
  sighting_date: string;
  notes?: string | null;
  created_at?: string | null;
  reporter?:
    | { display_name?: string | null; username?: string | null }
    | { display_name?: string | null; username?: string | null }[]
    | null;
}

interface LinkedPostSummary {
  id: string;
  description?: string | null;
  last_seen_area_label?: string | null;
  incident_date?: string | null;
}

interface MatchRow {
  id: string;
  lost_post_id: string;
  found_post_id: string;
  confidence_score?: number | null;
  match_status: string;
  notes?: string | null;
  created_at?: string | null;
  lost_post?: LinkedPostSummary | LinkedPostSummary[] | null;
  found_post?: LinkedPostSummary | LinkedPostSummary[] | null;
}

function firstOf<T>(value: T | T[] | null | undefined): T | undefined {
  return Array.isArray(value) ? value[0] : value ?? undefined;
}

export default async function LostFoundDetailPage({ params }: LostFoundDetailProps) {
  const { id } = await params;
  const supabase = await createClient();

  const [authResult, postResult, sightingsResult, matchesResult] = await Promise.all([
    supabase.auth.getUser(),
    supabase
      .from('lost_found_posts')
      .select(`
        id,
        reporter_id,
        report_type,
        status,
        description,
        last_seen_area_label,
        incident_date,
        created_at,
        reporter:profiles!lost_found_posts_reporter_id_fkey(id, username, display_name, avatar_path),
        species:species(common_name, name),
        animal:animals(name, sex, breeds(name))
      `)
      .eq('id', id)
      .single(),
    supabase
      .from('lost_found_sightings')
      .select(`
        id,
        sighting_area_label,
        sighting_date,
        notes,
        created_at,
        reporter:profiles(display_name, username)
      `)
      .eq('lost_found_post_id', id)
      .order('sighting_date', { ascending: false })
      .limit(50),
    supabase
      .from('lost_found_matches')
      .select(`
        id,
        lost_post_id,
        found_post_id,
        confidence_score,
        match_status,
        notes,
        created_at,
        lost_post:lost_found_posts!lost_post_id(id, description, last_seen_area_label, incident_date),
        found_post:lost_found_posts!found_post_id(id, description, last_seen_area_label, incident_date)
      `)
      .or(`lost_post_id.eq.${id},found_post_id.eq.${id}`)
      .order('created_at', { ascending: false })
      .limit(25),
  ]);

  if (postResult.error || !postResult.data) {
    notFound();
  }

  const user = authResult.data.user;
  const post = postResult.data as unknown as LostFoundPostDetail;
  const sightings = (sightingsResult.data as unknown as SightingRow[]) || [];
  const matches = (matchesResult.data as unknown as MatchRow[]) || [];

  const reporter = firstOf(post.reporter);
  const species = firstOf(post.species);
  const speciesLabel = species?.common_name || species?.name || 'Animal';
  const animal = firstOf(post.animal);
  const isLost = post.report_type === 'lost';
  const isReporter = Boolean(user && user.id === post.reporter_id);
  const reporterLabel = reporter?.display_name || reporter?.username || 'Community Member';
  const reporterInitial = reporterLabel.charAt(0).toUpperCase();

  return (
    <GlassPageContainer className="space-y-6">
      {/* Top Navigation & Privacy Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/lost-found" className="liquid-pill text-xs">
          <ArrowLeftIcon size={14} />
          <span>Back to Lost &amp; Found</span>
        </Link>
        <GlassBadge tone="sage" icon={<LockIcon size={12} />}>
          Coarse Neighborhood Privacy Protected
        </GlassBadge>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Report Column */}
        <div className="lg:col-span-2 space-y-6">
          <GlassCard variant="strong" padding="lg">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#245B45]/10 pb-4">
              <div className="flex flex-wrap items-center gap-2">
                <GlassBadge
                  tone={isLost ? 'crimson' : 'emerald'}
                  icon={isLost ? <AlertTriangleIcon size={12} /> : <CheckCircleIcon size={12} />}
                  className="uppercase tracking-wider"
                >
                  {post.report_type} Animal
                </GlassBadge>
                <GlassBadge tone="neutral" icon={<PawIcon size={12} />}>
                  {speciesLabel}
                </GlassBadge>
              </div>
              <GlassBadge tone="forest" icon={<ActivityIcon size={12} />} className="capitalize">
                Status: {post.status}
              </GlassBadge>
            </div>

            <h1 className="mt-5 text-2xl sm:text-3xl font-black tracking-tight text-[#17211D] break-words">
              {animal?.name || `${speciesLabel} ${isLost ? 'Missing' : 'Found'}`}
            </h1>

            <div className="mt-4 flex flex-wrap gap-2.5 text-xs">
              <span className="liquid-glass-subtle inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[#17211D]">
                <MapPinIcon size={14} className="text-[#D98769] shrink-0" />
                <span>
                  Location:{' '}
                  <strong className="break-words">{post.last_seen_area_label || 'Coarse Area'}</strong>
                </span>
              </span>
              <span className="liquid-glass-subtle inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[#17211D]">
                <CalendarIcon size={14} className="text-[#245B45] shrink-0" />
                <span>
                  Date: <strong>{formatBdDate(post.incident_date)}</strong>
                </span>
              </span>
            </div>

            <div className="mt-6 border-t border-[#245B45]/10 pt-6">
              <h2 className="flex items-center gap-2 text-sm font-bold text-[#17211D]">
                <FileTextIcon size={16} className="text-[#245B45] shrink-0" />
                <span>Description &amp; Distinguishing Features</span>
              </h2>
              <p className="mt-2.5 text-sm text-[#4E5D55] leading-relaxed whitespace-pre-line break-words">
                {post.description}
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
                  Public post displays coarse neighborhood area only to protect privacy.
                </p>
              </div>
            </div>
          </GlassCard>

          {/* Interactive Reporter & Community Sighting Controls */}
          <LostFoundActions
            postId={post.id}
            postStatus={post.status}
            isReporter={isReporter}
            isAuthenticated={Boolean(user)}
          />

          {/* Sightings Section */}
          <GlassCard padding="lg">
            <h2 className="flex items-center gap-2 text-lg font-bold text-[#17211D]">
              <CompassIcon size={19} className="text-[#245B45] shrink-0" />
              <span>Community Sightings ({sightings.length})</span>
            </h2>
            <p className="mt-1 text-xs text-[#4E5D55]">
              Sightings submitted by neighborhood members who may have spotted this animal.
            </p>

            {sightings.length === 0 ? (
              <div className="mt-5 rounded-2xl liquid-glass-subtle border-dashed border-[#245B45]/20 p-6 text-center text-xs text-[#4E5D55]">
                {user
                  ? 'No sightings reported yet. If you have seen this animal, use the Report Sighting form above.'
                  : 'Sign in to view or submit neighborhood sightings for this report.'}
              </div>
            ) : (
              <div className="mt-5 space-y-3.5">
                {sightings.map((s) => {
                  const sReporter = firstOf(s.reporter);
                  return (
                    <div key={s.id} className="rounded-2xl liquid-glass-subtle p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[#17211D]">
                        <span className="inline-flex items-center gap-1.5 min-w-0">
                          <MapPinIcon size={14} className="text-[#D98769] shrink-0" />
                          <span className="break-words">{s.sighting_area_label || 'Coarse Area'}</span>
                        </span>
                        <span className="inline-flex items-center gap-1 text-[#4E5D55] font-medium">
                          <CalendarIcon size={13} className="text-[#66856C]" />
                          <span>{formatBdDate(s.sighting_date)}</span>
                        </span>
                      </div>
                      {s.notes && (
                        <p className="mt-2 text-xs text-[#4E5D55] leading-relaxed break-words">
                          {s.notes}
                        </p>
                      )}
                      <p className="mt-2.5 text-[11px] font-medium text-[#66856C]">
                        Reported by @{sReporter?.username || 'member'}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </GlassCard>
        </div>

        {/* Sidebar / Match Candidate Column */}
        <div className="space-y-6">
          {/* Matches Card */}
          <GlassCard padding="md">
            <h2 className="flex items-center gap-2 text-base font-bold text-[#17211D]">
              <SparklesIcon size={17} className="text-[#245B45] shrink-0" />
              <span>Potential Matches ({matches.length})</span>
            </h2>
            <p className="mt-1 text-xs text-[#4E5D55] leading-relaxed">
              Deterministic rule &amp; AI candidate suggestions. Human verification required before
              confirmation.
            </p>

            {matches.length === 0 ? (
              <div className="mt-4 rounded-2xl liquid-glass-subtle border-dashed border-[#245B45]/20 p-5 text-center text-xs text-[#4E5D55]">
                No match candidates identified yet.
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {matches.map((m) => {
                  const otherPost = firstOf(m.lost_post_id === id ? m.found_post : m.lost_post);
                  return (
                    <div
                      key={m.id}
                      className="rounded-2xl liquid-glass-subtle border-emerald-500/25 p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <GlassBadge tone="emerald">
                          Confidence: {Math.round((m.confidence_score || 0.6) * 100)}%
                        </GlassBadge>
                        <span className="text-[11px] font-semibold capitalize text-[#245B45]">
                          {m.match_status.replace(/_/g, ' ')}
                        </span>
                      </div>
                      <p className="mt-2.5 text-xs text-[#17211D] line-clamp-2 leading-relaxed break-words">
                        {otherPost?.description || m.notes || 'Matching animal report'}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#4E5D55]">
                        <span className="inline-flex items-center gap-1 min-w-0">
                          <MapPinIcon size={12} className="text-[#D98769] shrink-0" />
                          <span className="truncate">
                            {otherPost?.last_seen_area_label || 'Coarse Area'}
                          </span>
                        </span>
                        {otherPost?.id && (
                          <Link
                            href={`/lost-found/${otherPost.id}`}
                            className="inline-flex items-center gap-1 font-bold text-[#245B45] hover:underline"
                          >
                            <span>Inspect</span>
                            <ArrowRightIcon size={12} />
                          </Link>
                        )}
                      </div>

                      <LostFoundMatchButtons
                        matchId={m.id}
                        currentStatus={m.match_status}
                        isAuthenticated={Boolean(user)}
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </GlassCard>

          {/* Safety & Protocol Card */}
          <GlassAlert
            tone="warning"
            icon={<ShieldCheckIcon size={18} className="text-[#8C4328]" />}
            title="Safe Reunion Guidelines"
          >
            <ul className="mt-2 space-y-1.5 text-xs list-disc list-inside">
              <li>Meet only in safe, public daylight locations.</li>
              <li>Ask for distinct verification photos or vaccination cards.</li>
              <li>Never send money for recovery or transport. KINNIPAW is 100% free.</li>
            </ul>
          </GlassAlert>
        </div>
      </div>
    </GlassPageContainer>
  );
}
