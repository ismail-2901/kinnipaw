import React from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import {
  GlassBadge,
  GlassCard,
  GlassLinkButton,
  GlassPageContainer,
} from '@/components/ui/liquid';
import {
  ArrowRightIcon,
  CompassIcon,
  HeartIcon,
  LockIcon,
  PawIcon,
  SearchIcon,
  ShieldCheckIcon,
  SirenIcon,
  SparklesIcon,
  StethoscopeIcon,
} from '@/components/ui/icons';

export default async function HomePage() {
  let dbConnected = false;
  let stats = {
    animals: 0,
    adoptions: 0,
    rescues: 0,
    providers: 0,
  };

  try {
    const supabase = await createClient();
    const [animalsRes, adoptionsRes, rescuesRes, providersRes] = await Promise.all([
      supabase.from('animals').select('*', { count: 'exact', head: true }),
      supabase.from('adoption_listings').select('*', { count: 'exact', head: true }).eq('listing_status', 'active'),
      supabase.from('rescue_cases').select('*', { count: 'exact', head: true }).eq('case_status', 'open'),
      supabase.from('provider_profiles').select('*', { count: 'exact', head: true }),
    ]);

    dbConnected = !animalsRes.error && !adoptionsRes.error && !providersRes.error;
    stats = {
      animals: animalsRes.count || 0,
      adoptions: adoptionsRes.count || 0,
      rescues: rescuesRes.count || 0,
      providers: providersRes.count || 0,
    };
  } catch {
    // Graceful fallback if local database is temporarily unreachable
  }

  const modules = [
    {
      href: '/animals',
      title: 'Animal Profiles & Care',
      description: 'Unified digital passports for dogs, cats, birds, rabbits & more — with vaccinations and reminders.',
      icon: PawIcon,
      accent: 'from-[#2D6F55] to-[#1B4736]',
      badge: 'Care Passport',
    },
    {
      href: '/adoption',
      title: 'Lawful Adoption',
      description: 'Responsible, zero-fee companion rehoming with transparent screening and anti-wildlife trade checks.',
      icon: HeartIcon,
      accent: 'from-[#D98769] to-[#B86548]',
      badge: 'Zero Commerce',
    },
    {
      href: '/rescue',
      title: 'Rescue Coordination',
      description: 'Triage urgent distress calls, assign nearby volunteers, and route wildlife safely to forest authorities.',
      icon: SirenIcon,
      accent: 'from-[#DC2626] to-[#B91C1C]',
      badge: 'Live Dispatch',
    },
    {
      href: '/lost-found',
      title: 'Lost & Found Alerts',
      description: 'Privacy-preserving neighborhood sightings and reunion matching without exposing exact home locations.',
      icon: SearchIcon,
      accent: 'from-[#526E57] to-[#344B39]',
      badge: 'Privacy-First',
    },
    {
      href: '/providers',
      title: 'Verified Care Providers',
      description: 'Discover certified veterinary clinics, animal hospitals, shelters, and ethical care professionals.',
      icon: StethoscopeIcon,
      accent: 'from-[#245B45] to-[#143629]',
      badge: 'Accredited',
    },
    {
      href: '/care-assistant',
      title: 'AI Care Companion',
      description: 'Safe educational nutrition, habit, and wellness guidance with automatic veterinary emergency alerts.',
      icon: SparklesIcon,
      accent: 'from-[#66856C] to-[#245B45]',
      badge: 'Non-Diagnostic',
    },
  ];

  return (
    <GlassPageContainer className="space-y-8 sm:space-y-10">
      {/* Main Liquid Glass Hero */}
      <section className="relative overflow-hidden rounded-[32px] liquid-glass-strong p-6 sm:p-10 lg:p-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-16 h-72 w-72 rounded-full bg-[#245B45]/12 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-12 h-64 w-64 rounded-full bg-[#D98769]/16 blur-3xl"
        />

        <div className="relative z-10 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7 space-y-5">
            <GlassBadge
              tone="forest"
              icon={<span className="h-2 w-2 shrink-0 rounded-full bg-emerald-600" aria-hidden="true" />}
            >
              Trusted Animal Welfare Ecosystem • Bangladesh
            </GlassBadge>

            <h1 className="text-3xl font-black tracking-tight text-[#17211D] sm:text-5xl leading-[1.1]">
              One Platform.{' '}
              <span className="bg-gradient-to-r from-[#245B45] via-[#387357] to-[#66856C] bg-clip-text text-transparent">
                Every Animal.
              </span>{' '}
              One Connected Ecosystem.
            </h1>

            <p className="max-w-xl text-sm sm:text-base text-[#4E5D55] leading-relaxed">
              A warm, privacy-first digital home for animal guardians, responsible adopters,
              volunteer rescuers, and veterinary professionals across Bangladesh — built for every
              companion species with welfare above all else.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <GlassLinkButton href="/adoption" variant="primary" size="lg">
                <HeartIcon size={18} />
                <span>Explore Adoptions</span>
                <ArrowRightIcon size={16} />
              </GlassLinkButton>
              <GlassLinkButton href="/rescue" variant="danger" size="lg">
                <SirenIcon size={18} />
                <span>Rescue Network</span>
              </GlassLinkButton>
              <GlassLinkButton href="/feed" variant="glass" size="lg">
                <CompassIcon size={18} />
                <span>Community Feed</span>
              </GlassLinkButton>
            </div>
          </div>

          {/* Live Ecosystem Pulse Bento Glass Card */}
          <div className="lg:col-span-5">
            <div className="rounded-[28px] liquid-glass-dark p-6 text-white space-y-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-200">
                  Live Ecosystem Pulse
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-2.5 py-1 text-[11px] font-semibold text-emerald-100 border border-white/15">
                  <ShieldCheckIcon size={13} />
                  {dbConnected ? 'Live Database' : 'Standby Mode'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {[
                  { label: 'Registered Animals', value: stats.animals, href: '/animals' },
                  { label: 'Active Adoptions', value: stats.adoptions, href: '/adoption' },
                  { label: 'Open Rescues', value: stats.rescues, href: '/rescue' },
                  { label: 'Care Providers', value: stats.providers, href: '/providers' },
                ].map((stat) => (
                  <Link
                    key={stat.label}
                    href={stat.href}
                    className="rounded-2xl bg-white/[0.08] p-4 border border-white/12 transition hover:bg-white/[0.14]"
                  >
                    <p className="text-2xl sm:text-3xl font-black tracking-tight text-white">
                      {stat.value}
                    </p>
                    <p className="mt-1 text-[11px] font-medium text-emerald-100/80">{stat.label}</p>
                  </Link>
                ))}
              </div>

              <div className="rounded-2xl bg-white/[0.07] border border-white/10 p-3.5 text-xs text-emerald-100/90 leading-relaxed flex items-start gap-2.5">
                <LockIcon size={16} className="text-[#E6A38A] shrink-0 mt-0.5" />
                <span>
                  Public posts display coarse area labels only. Private coordinates, home
                  addresses, and photo EXIF data are protected by default.
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6-Module Liquid Glass Ecosystem Grid */}
      <section aria-labelledby="ecosystem-modules-heading" className="space-y-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#66856C]">
              Connected Modules
            </p>
            <h2
              id="ecosystem-modules-heading"
              className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight text-[#17211D]"
            >
              Everything Your Companion Needs
            </h2>
          </div>
          <Link
            href="/sign-up"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#245B45] hover:underline"
          >
            <span>Create free guardian account</span>
            <ArrowRightIcon size={15} />
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {modules.map((mod) => {
            const Icon = mod.icon;
            return (
              <Link key={mod.href} href={mod.href} className="group block">
                <GlassCard interactive className="h-full flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <span
                        className={`flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br ${mod.accent} text-white shadow-md`}
                      >
                        <Icon size={22} />
                      </span>
                      <GlassBadge tone="neutral">{mod.badge}</GlassBadge>
                    </div>
                    <h3 className="mt-5 text-lg font-bold text-[#17211D] group-hover:text-[#245B45] transition">
                      {mod.title}
                    </h3>
                    <p className="mt-2 text-sm text-[#4E5D55] leading-relaxed">
                      {mod.description}
                    </p>
                  </div>

                  <div className="mt-6 flex items-center gap-1.5 text-xs font-bold text-[#245B45]">
                    <span>Open module</span>
                    <ArrowRightIcon
                      size={14}
                      className="transition-transform duration-200 group-hover:translate-x-1"
                    />
                  </div>
                </GlassCard>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Welfare & Trust Pillars */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <GlassCard variant="subtle" padding="md">
          <div className="flex items-center gap-2.5 text-[#245B45]">
            <ShieldCheckIcon size={19} />
            <h3 className="text-sm font-bold text-[#17211D]">Wildlife Act 2026 Aligned</h3>
          </div>
          <p className="mt-2 text-xs text-[#4E5D55] leading-relaxed">
            Strict species safeguards prohibit protected wildlife trade and route injured wild
            fauna directly to authorized Bangladesh Forest Department authorities.
          </p>
        </GlassCard>

        <GlassCard variant="subtle" padding="md">
          <div className="flex items-center gap-2.5 text-[#B86548]">
            <LockIcon size={19} />
            <h3 className="text-sm font-bold text-[#17211D]">Privacy & Safety First</h3>
          </div>
          <p className="mt-2 text-xs text-[#4E5D55] leading-relaxed">
            Row-level security protects health records, adoption applications, and direct messages.
            Never exposes exact residential GPS publicly.
          </p>
        </GlassCard>

        <GlassCard variant="subtle" padding="md">
          <div className="flex items-center gap-2.5 text-[#245B45]">
            <StethoscopeIcon size={19} />
            <h3 className="text-sm font-bold text-[#17211D]">Veterinary Boundaries</h3>
          </div>
          <p className="mt-2 text-xs text-[#4E5D55] leading-relaxed">
            Educational AI care guidance never diagnoses or prescribes medication — urgent symptoms
            surface immediate veterinary emergency alerts.
          </p>
        </GlassCard>
      </section>
    </GlassPageContainer>
  );
}
