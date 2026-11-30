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
  ActivityIcon,
  AlertTriangleIcon,
  ArrowRightIcon,
  CalendarIcon,
  CheckCircleIcon,
  LockIcon,
  MapPinIcon,
  PawIcon,
  PlusIcon,
  SearchIcon,
} from '@/components/ui/icons';

interface LostFoundPageProps {
  searchParams: Promise<{ type?: string; species?: string; area?: string }>;
}

interface SpeciesRel {
  common_name?: string | null;
  name?: string | null;
}

interface AnimalRel {
  name?: string | null;
  sex?: string | null;
  breeds?: { name?: string | null } | { name?: string | null }[] | null;
}

interface ReporterRel {
  display_name?: string | null;
  city?: string | null;
  area_label?: string | null;
}

interface LostFoundPostRow {
  id: string;
  report_type: string;
  description: string;
  last_seen_area_label?: string | null;
  incident_date: string;
  status: string;
  media_paths?: unknown;
  created_at: string;
  reporter?: ReporterRel | ReporterRel[] | null;
  species?: SpeciesRel | SpeciesRel[] | null;
  animal?: AnimalRel | AnimalRel[] | null;
}

export default async function LostFoundPage({ searchParams }: LostFoundPageProps) {
  const { type, species, area } = await searchParams;
  const reportType: 'lost' | 'found' = type === 'found' ? 'found' : 'lost';
  const supabase = await createClient();

  let query = supabase
    .from('lost_found_posts')
    .select(`
      id,
      report_type,
      description,
      last_seen_area_label,
      incident_date,
      status,
      media_paths,
      created_at,
      reporter:profiles!lost_found_posts_reporter_id_fkey(display_name, city, area_label),
      species:species(common_name, name),
      animal:animals(name, sex, breeds(name))
    `)
    .eq('status', 'active')
    .eq('report_type', reportType)
    .order('created_at', { ascending: false })
    .limit(36);

  if (area) {
    query = query.ilike('last_seen_area_label', `%${area}%`);
  }

  const { data: posts, error } = await query;
  const rawPosts = (posts as unknown as LostFoundPostRow[]) || [];

  const items = rawPosts.filter((p) => {
    if (!species || species === 'all') return true;
    const sp = Array.isArray(p.species) ? p.species[0] : p.species;
    const label = sp?.common_name || sp?.name || '';
    return label.toLowerCase() === species.toLowerCase();
  });

  const buildFilterHref = (nextType: 'lost' | 'found') => {
    const params = new URLSearchParams({ type: nextType });
    if (species) params.set('species', species);
    if (area) params.set('area', area);
    return `/lost-found?${params.toString()}`;
  };

  return (
    <GlassPageContainer className="space-y-6 sm:space-y-8">
      {/* Liquid Glass Hero */}
      <GlassHero
        eyebrow={
          <GlassBadge tone="dark" icon={<SearchIcon size={13} />}>
            Community Reunion Network
          </GlassBadge>
        }
        title="Lost & Found Animals"
        description="Quickly reunite separated animals with their families. Strict location privacy: coarse neighborhood labels only, never exact private addresses."
        actions={
          <GlassLinkButton href="/lost-found/new" variant="warm" size="md">
            <PlusIcon size={16} />
            <span>Report Lost or Found</span>
          </GlassLinkButton>
        }
      />

      {/* Toggle Lost vs Found + Privacy Indicator */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Lost and found report categories"
          className="flex flex-wrap items-center gap-2"
        >
          <Link
            href={buildFilterHref('lost')}
            role="tab"
            aria-selected={reportType === 'lost'}
            className={`liquid-pill ${reportType === 'lost' ? 'liquid-pill-danger' : ''}`}
          >
            <AlertTriangleIcon size={14} />
            <span>Lost Animals (Missing)</span>
          </Link>
          <Link
            href={buildFilterHref('found')}
            role="tab"
            aria-selected={reportType === 'found'}
            className={`liquid-pill ${reportType === 'found' ? 'liquid-pill-active' : ''}`}
          >
            <CheckCircleIcon size={14} />
            <span>Found Animals (Spotted / Sheltered)</span>
          </Link>
        </div>

        <GlassBadge tone="sage" icon={<LockIcon size={12} />}>
          Coarse Neighborhood Labels Only
        </GlassBadge>
      </div>

      {error && (
        <GlassAlert
          tone="danger"
          icon={<AlertTriangleIcon size={17} />}
          title="Unable to load lost & found reports"
        >
          We could not retrieve active community reports right now. Please refresh the page or try
          again shortly.
        </GlassAlert>
      )}

      {/* Posts Grid */}
      {!error && items.length === 0 ? (
        <GlassEmptyState
          icon={<SearchIcon size={28} />}
          title={`No ${reportType === 'lost' ? 'lost' : 'found'} reports found`}
          description="There are currently no active reports in this category."
          action={
            <GlassLinkButton href="/lost-found/new" variant="warm" size="md">
              <PlusIcon size={16} />
              <span>Report Lost or Found</span>
            </GlassLinkButton>
          }
        />
      ) : (
        !error && (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((post) => {
              const sp = Array.isArray(post.species) ? post.species[0] : post.species;
              const speciesLabel = sp?.common_name || sp?.name || 'Animal';
              const an = Array.isArray(post.animal) ? post.animal[0] : post.animal;
              const isLost = post.report_type === 'lost';

              return (
                <GlassCard
                  key={post.id}
                  interactive
                  className="flex h-full flex-col"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <GlassBadge
                      tone={isLost ? 'crimson' : 'emerald'}
                      icon={isLost ? <AlertTriangleIcon size={12} /> : <CheckCircleIcon size={12} />}
                      className="uppercase tracking-wider"
                    >
                      {post.report_type}
                    </GlassBadge>
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-[#4E5D55]">
                      <CalendarIcon size={13} className="text-[#66856C] shrink-0" />
                      <span>{formatBdDate(post.incident_date)}</span>
                    </span>
                  </div>

                  <h2 className="mt-4 text-lg font-bold text-[#17211D] leading-snug break-words">
                    {an?.name || `${speciesLabel} reported`}
                  </h2>

                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs font-semibold text-[#4E5D55]">
                    <span className="inline-flex items-center gap-1.5 min-w-0">
                      <MapPinIcon size={14} className="text-[#D98769] shrink-0" />
                      <span className="break-words">{post.last_seen_area_label || 'Coarse Area'}</span>
                    </span>
                    {an?.name && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#245B45]/8 px-2 py-0.5 text-[11px] font-semibold text-[#245B45]">
                        <PawIcon size={11} />
                        <span>{speciesLabel}</span>
                      </span>
                    )}
                  </div>

                  <p className="mt-3 line-clamp-3 text-sm text-[#4E5D55] leading-relaxed break-words">
                    {post.description}
                  </p>

                  <div className="mt-auto pt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#245B45]/10">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4E5D55] capitalize">
                      <ActivityIcon size={13} className="text-[#66856C] shrink-0" />
                      <span>Status: {post.status}</span>
                    </span>
                    <GlassLinkButton href={`/lost-found/${post.id}`} variant="primary" size="sm">
                      <span>View Report &amp; Sightings</span>
                      <ArrowRightIcon size={14} />
                    </GlassLinkButton>
                  </div>
                </GlassCard>
              );
            })}
          </div>
        )
      )}
    </GlassPageContainer>
  );
}
