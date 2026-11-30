import React from 'react';
import Link from 'next/link';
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
  AlertTriangleIcon,
  ArrowRightIcon,
  CheckCircleIcon,
  MapPinIcon,
  PlusIcon,
  ShieldCheckIcon,
  StarIcon,
  StethoscopeIcon,
} from '@/components/ui/icons';

interface ProvidersPageProps {
  searchParams: Promise<{ type?: string; city?: string }>;
}

interface ProviderListRow {
  id: string;
  provider_type: string;
  public_name: string;
  verification_status: string | null;
  public_address: string | null;
  description: string | null;
  services?: Array<{
    service_name: string;
    price_range_description?: string | null;
    is_active?: boolean | null;
  }>;
  reviews?: Array<{ rating: number }>;
}

const VALID_PROVIDER_TYPES = new Set([
  'veterinarian',
  'clinic',
  'groomer',
  'trainer',
  'boarding',
  'other',
]);

export default async function ProvidersDirectoryPage({ searchParams }: ProvidersPageProps) {
  const { type: rawType, city } = await searchParams;
  const type = rawType && VALID_PROVIDER_TYPES.has(rawType) ? rawType : undefined;
  const supabase = await createClient();

  let query = supabase
    .from('provider_profiles')
    .select(`
      id,
      provider_type,
      public_name,
      verification_status,
      public_address,
      description,
      services:provider_services(service_name, price_range_description, is_active),
      reviews:provider_reviews(rating)
    `)
    .order('created_at', { ascending: false })
    .limit(36);

  if (type) {
    query = query.eq('provider_type', type);
  }

  if (city) {
    query = query.ilike('public_address', `%${city}%`);
  }

  const { data: providers, error } = await query;

  const items = ((providers as ProviderListRow[] | null) || []).map((p) => {
    const ratings = p.reviews?.map((r) => r.rating) || [];
    const avgRating =
      ratings.length > 0
        ? (ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(1)
        : null;
    const activeServices = (p.services || []).filter((s) => s.is_active !== false);
    return {
      ...p,
      services: activeServices,
      average_rating: avgRating,
      review_count: ratings.length,
    };
  });

  const verifiedCount = items.filter((p) => p.verification_status === 'verified').length;

  const providerFilters = [
    { label: 'All Providers', value: 'all' },
    { label: 'Veterinarians', value: 'veterinarian' },
    { label: 'Clinics & Hospitals', value: 'clinic' },
    { label: 'Groomers', value: 'groomer' },
    { label: 'Trainers', value: 'trainer' },
    { label: 'Boarding / Daycare', value: 'boarding' },
  ];

  return (
    <GlassPageContainer className="space-y-7">
      <GlassHero
        eyebrow={
          <GlassBadge tone="dark" icon={<StethoscopeIcon size={13} />}>
            Professional Animal Care Network
          </GlassBadge>
        }
        title="Animal Care & Veterinary Directory"
        description="Find certified veterinarians, ethical groomers, animal trainers, and boarding facilities across Bangladesh."
        actions={
          <GlassLinkButton href="/providers/register" variant="glass" size="md">
            <PlusIcon size={16} />
            <span>Register as Care Provider</span>
          </GlassLinkButton>
        }
      />

      {/* Metric Bento Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <GlassCard variant="subtle" padding="sm" className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#4E5D55]">
              Listed Providers
            </p>
            <p className="mt-1 text-2xl font-black text-[#17211D]">{items.length}</p>
          </div>
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#2D6F55] to-[#1B4736] text-white shadow-sm">
            <StethoscopeIcon size={20} />
          </span>
        </GlassCard>

        <GlassCard variant="subtle" padding="sm" className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#4E5D55]">
              Verified Licenses
            </p>
            <p className="mt-1 text-2xl font-black text-[#17211D]">{verifiedCount}</p>
          </div>
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#66856C] to-[#245B45] text-white shadow-sm">
            <ShieldCheckIcon size={20} />
          </span>
        </GlassCard>

        <GlassCard variant="subtle" padding="sm" className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#4E5D55]">
              Region Coverage
            </p>
            <p className="mt-1 truncate text-base font-extrabold text-[#17211D]">
              {city ? city : 'All Bangladesh'}
            </p>
          </div>
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#D98769] to-[#B86548] text-white shadow-sm">
            <MapPinIcon size={20} />
          </span>
        </GlassCard>
      </div>

      {/* Specialty Filter Pills */}
      <GlassCard variant="subtle" padding="sm" className="flex flex-wrap items-center gap-2">
        <span className="mr-1 text-xs font-bold uppercase tracking-wider text-[#4E5D55]">
          Specialty:
        </span>
        {providerFilters.map((pf) => {
          const active = (!type && pf.value === 'all') || type === pf.value;
          return (
            <Link
              key={pf.value}
              href={pf.value === 'all' ? '/providers' : `/providers?type=${pf.value}`}
              className={`liquid-pill ${active ? 'liquid-pill-active' : ''}`}
            >
              {pf.label}
            </Link>
          );
        })}
      </GlassCard>

      {error && (
        <GlassAlert
          tone="danger"
          icon={<AlertTriangleIcon size={17} />}
          title="Unable to load care providers"
        >
          We could not retrieve the provider directory right now. Please refresh and try again.
        </GlassAlert>
      )}

      {/* Providers Grid */}
      {!error && items.length === 0 ? (
        <GlassEmptyState
          icon={<StethoscopeIcon size={28} />}
          title="No care providers registered yet"
          description="Are you a licensed veterinarian or certified animal groomer? Join the KINNIPAW network today."
          action={
            <GlassLinkButton href="/providers/register" variant="primary" size="md">
              <PlusIcon size={16} />
              <span>Register as Care Provider</span>
            </GlassLinkButton>
          }
        />
      ) : (
        !error && (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((p) => {
              const isVerified = p.verification_status === 'verified';

              return (
                <GlassCard key={p.id} interactive className="flex h-full flex-col">
                  <div className="flex-1 pb-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <GlassBadge tone="forest" className="capitalize">
                        {p.provider_type}
                      </GlassBadge>
                      {isVerified ? (
                        <GlassBadge tone="sky" icon={<CheckCircleIcon size={13} />}>
                          Verified Provider
                        </GlassBadge>
                      ) : (
                        <GlassBadge tone="neutral">Unverified</GlassBadge>
                      )}
                    </div>

                    <h2 className="mt-4 text-lg font-bold text-[#17211D] break-words">
                      {p.public_name}
                    </h2>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-[#4E5D55] min-w-0">
                      <MapPinIcon size={14} className="shrink-0 text-[#66856C]" />
                      <span className="break-words">{p.public_address || 'Bangladesh'}</span>
                    </p>

                    {p.average_rating ? (
                      <div className="mt-2.5 inline-flex items-center gap-1.5 text-xs">
                        <StarIcon size={14} className="shrink-0 text-amber-500" />
                        <span className="font-bold text-[#17211D]">{p.average_rating}</span>
                        <span className="text-[#4E5D55]">({p.review_count} reviews)</span>
                      </div>
                    ) : (
                      <span className="mt-2.5 block text-xs text-[#4E5D55]/80">
                        New provider (no reviews yet)
                      </span>
                    )}

                    {p.description && (
                      <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-[#4E5D55] break-words">
                        {p.description}
                      </p>
                    )}

                    {/* Active services tags */}
                    {p.services.length > 0 && (
                      <div className="mt-4 flex flex-wrap gap-1.5">
                        {p.services.slice(0, 3).map((s, idx) => (
                          <span
                            key={idx}
                            className="rounded-full border border-[#245B45]/12 bg-[#245B45]/[0.06] px-2.5 py-0.5 text-[11px] font-medium text-[#252A27] break-words"
                          >
                            {s.service_name}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-[#245B45]/10 pt-4">
                    {isVerified ? (
                      <GlassBadge tone="emerald" icon={<ShieldCheckIcon size={13} />}>
                        Verified Care
                      </GlassBadge>
                    ) : (
                      <GlassBadge tone="neutral">Unverified</GlassBadge>
                    )}
                    <GlassLinkButton href={`/providers/${p.id}`} variant="primary" size="sm">
                      <span>View &amp; Book</span>
                      <ArrowRightIcon size={13} />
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
