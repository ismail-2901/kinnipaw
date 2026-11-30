import React from 'react';
import { notFound } from 'next/navigation';
import { formatBdDate } from '@kinnipaw/utils';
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
  ArrowLeftIcon,
  CheckCircleIcon,
  ClockIcon,
  MapPinIcon,
  ShieldCheckIcon,
  StarIcon,
  StethoscopeIcon,
} from '@/components/ui/icons';
import { ProviderActions } from '@/components/features/ProviderActions';

interface ProviderDetailPageProps {
  params: Promise<{ id: string }>;
}

interface ProviderService {
  id: string;
  service_name: string;
  description?: string | null;
  price_range_description?: string | null;
  is_active?: boolean | null;
}

interface ProviderReview {
  id: string;
  rating: number;
  body?: string | null;
  created_at: string;
  reviewer?:
    | { display_name?: string | null; username?: string | null }
    | Array<{ display_name?: string | null; username?: string | null }>
    | null;
}

interface ProviderDetail {
  id: string;
  user_id: string | null;
  provider_type: string;
  public_name: string;
  verification_status: string | null;
  public_address: string | null;
  description: string | null;
  services?: ProviderService[];
  reviews?: ProviderReview[];
}

interface UserAnimalRow {
  id: string;
  name: string;
  species?:
    | { common_name?: string | null; name?: string | null }
    | Array<{ common_name?: string | null; name?: string | null }>
    | null;
}

export default async function ProviderDetailPage({ params }: ProviderDetailPageProps) {
  const { id } = await params;
  const supabase = await createClient();

  const [authResult, providerResult] = await Promise.all([
    supabase.auth.getUser(),
    supabase
      .from('provider_profiles')
      .select(`
        id,
        user_id,
        provider_type,
        public_name,
        verification_status,
        public_address,
        description,
        services:provider_services(id, service_name, description, price_range_description, is_active),
        reviews:provider_reviews(
          id,
          rating,
          body,
          created_at,
          reviewer:profiles(display_name, username)
        )
      `)
      .eq('id', id)
      .single(),
  ]);

  if (providerResult.error || !providerResult.data) {
    notFound();
  }

  const user = authResult.data.user;
  let userAnimals: Array<{ id: string; name: string; speciesName?: string | null }> = [];

  if (user) {
    const { data: animalsData } = await supabase
      .from('animals')
      .select('id, name, species:species(common_name, name)')
      .eq('owner_id', user.id)
      .order('created_at', { ascending: false })
      .limit(50);

    userAnimals = ((animalsData as unknown as UserAnimalRow[] | null) || []).map((a) => {
      const sp = Array.isArray(a.species) ? a.species[0] : a.species;
      return {
        id: a.id,
        name: a.name,
        speciesName: sp?.common_name || sp?.name || null,
      };
    });
  }

  const p = providerResult.data as ProviderDetail;
  const reviews = (p.reviews || []).sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
  const services = (p.services || []).filter((s) => s.is_active !== false);
  const ratings = reviews.map((r) => r.rating);
  const avgRating =
    ratings.length > 0
      ? (ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(1)
      : null;

  return (
    <GlassPageContainer className="space-y-6">
      <div>
        <GlassLinkButton href="/providers" variant="glass" size="sm">
          <ArrowLeftIcon size={15} />
          <span>Back to Care Providers</span>
        </GlassLinkButton>
      </div>

      <GlassHero
        eyebrow={
          <div className="flex flex-wrap items-center gap-2">
            <GlassBadge tone="dark" icon={<StethoscopeIcon size={13} />} className="capitalize">
              {p.provider_type}
            </GlassBadge>
            {p.verification_status === 'verified' ? (
              <GlassBadge tone="dark" icon={<CheckCircleIcon size={13} />}>
                Verified License
              </GlassBadge>
            ) : (
              <GlassBadge tone="dark">Unverified</GlassBadge>
            )}
          </div>
        }
        title={<span className="break-words">{p.public_name}</span>}
        description={
          <span className="inline-flex flex-wrap items-center gap-x-4 gap-y-1.5">
            <span className="inline-flex items-center gap-1.5 min-w-0">
              <MapPinIcon size={15} className="shrink-0 text-emerald-200" />
              <span className="break-words">{p.public_address || 'Bangladesh'}</span>
            </span>
            {avgRating && (
              <span className="inline-flex items-center gap-1.5 font-semibold text-white">
                <StarIcon size={15} className="shrink-0 text-amber-300" />
                <span>{avgRating}</span>
                <span className="text-emerald-100/80 font-normal">
                  ({reviews.length} {reviews.length === 1 ? 'review' : 'reviews'})
                </span>
              </span>
            )}
          </span>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Main Info */}
        <div className="space-y-6 lg:col-span-2">
          {/* Metric Summary Bento */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <GlassCard variant="subtle" padding="sm">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#4E5D55]">
                Rating
              </p>
              <p className="mt-1 flex items-center gap-1.5 text-xl font-black text-[#17211D]">
                <StarIcon size={17} className="text-amber-500" />
                <span>{avgRating ?? 'New'}</span>
              </p>
            </GlassCard>

            <GlassCard variant="subtle" padding="sm">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#4E5D55]">
                Client Reviews
              </p>
              <p className="mt-1 text-xl font-black text-[#17211D]">{reviews.length}</p>
            </GlassCard>

            <GlassCard variant="subtle" padding="sm">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#4E5D55]">
                Listed Services
              </p>
              <p className="mt-1 text-xl font-black text-[#17211D]">{services.length}</p>
            </GlassCard>
          </div>

          {/* About */}
          <GlassCard variant="strong" padding="lg">
            <h2 className="text-base font-bold text-[#17211D]">About this Provider</h2>
            <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-[#36453E] break-words">
              {p.description ||
                'Dedicated to providing high quality, ethical animal care and wellness services.'}
            </p>
          </GlassCard>

          {/* Offered Services */}
          <GlassCard padding="lg">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#245B45]/10 text-[#245B45]">
                <StethoscopeIcon size={18} />
              </span>
              <h2 className="text-lg font-bold text-[#17211D]">Care Services &amp; Pricing</h2>
            </div>

            <div className="mt-4 space-y-3">
              {services.length > 0 ? (
                services.map((s) => (
                  <div
                    key={s.id}
                    className="liquid-glass-subtle flex flex-col items-start justify-between gap-2.5 rounded-2xl p-4 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-[#17211D] break-words">
                        {s.service_name}
                      </h3>
                      {s.description && (
                        <p className="mt-1 text-xs leading-relaxed text-[#4E5D55] break-words">
                          {s.description}
                        </p>
                      )}
                    </div>
                    {s.price_range_description && (
                      <GlassBadge tone="forest" className="shrink-0">
                        {s.price_range_description}
                      </GlassBadge>
                    )}
                  </div>
                ))
              ) : (
                <p className="text-xs text-[#4E5D55]">No specific services listed yet.</p>
              )}
            </div>
          </GlassCard>

          {/* Reviews Section */}
          <GlassCard padding="lg">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500/12 text-amber-700">
                  <StarIcon size={18} />
                </span>
                <h2 className="text-lg font-bold text-[#17211D]">
                  Client Reviews ({reviews.length})
                </h2>
              </div>
            </div>

            {reviews.length === 0 ? (
              <p className="mt-4 text-xs text-[#4E5D55]">
                No reviews yet for this care provider. Be the first guardian to share your
                experience!
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {reviews.map((r) => {
                  const reviewerObj = Array.isArray(r.reviewer) ? r.reviewer[0] : r.reviewer;
                  const reviewerName = reviewerObj?.display_name || 'Guardian';

                  return (
                    <div key={r.id} className="liquid-glass-subtle rounded-2xl p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#66856C] to-[#245B45] text-[11px] font-bold text-white">
                            {reviewerName[0]?.toUpperCase() || 'G'}
                          </span>
                          <span className="font-bold text-[#17211D] break-words">
                            {reviewerName}
                          </span>
                        </div>
                        <GlassBadge tone="amber" icon={<StarIcon size={12} />}>
                          {r.rating} / 5
                        </GlassBadge>
                      </div>
                      {r.body && (
                        <p className="mt-2.5 text-xs leading-relaxed text-[#36453E] break-words">
                          {r.body}
                        </p>
                      )}
                      <p className="mt-2 inline-flex items-center gap-1 text-[11px] text-[#4E5D55]/85">
                        <ClockIcon size={11} className="shrink-0" />
                        <span>{formatBdDate(r.created_at)}</span>
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </GlassCard>
        </div>

        {/* Sidebar Interactive Booking & Review Actions */}
        <div className="space-y-5">
          <ProviderActions
            providerId={p.id}
            providerName={p.public_name}
            isAuthenticated={Boolean(user)}
            animals={userAnimals}
          />

          <GlassAlert
            tone="wildlife"
            icon={<ShieldCheckIcon size={18} className="text-emerald-300" />}
            title="Ethical Practice Standard"
          >
            All listed professionals adhere to humane handling and lawful animal care guidelines. No
            harmful procedures or unauthorized wildlife treatment.
          </GlassAlert>
        </div>
      </div>
    </GlassPageContainer>
  );
}
