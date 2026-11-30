import React from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { getStaffContext } from '@/lib/auth/guards';
import {
  GlassBadge,
  GlassCard,
  GlassHero,
  GlassLinkButton,
  GlassPageContainer,
} from '@/components/ui/liquid';
import {
  ArrowRightIcon,
  CompassIcon,
  FileTextIcon,
  HeartIcon,
  HomeIcon,
  LockIcon,
  LogInIcon,
  PawIcon,
  SearchIcon,
  ShieldCheckIcon,
  SirenIcon,
  SparklesIcon,
  StethoscopeIcon,
  UsersIcon,
} from '@/components/ui/icons';

export default async function AdminDashboardPage() {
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
            Restricted Area
          </GlassBadge>
          <h1 className="text-xl font-extrabold text-[#17211D]">
            {staff ? 'Permission Denied' : 'Staff Sign-In Required'}
          </h1>
          <p className="mx-auto max-w-md text-sm text-[#4E5D55] leading-relaxed">
            {staff
              ? 'Your account does not hold moderator or administrator permissions required to access KINNIPAW Platform Operations.'
              : 'Sign in with an authorized moderator or administrator account to access Platform Operations.'}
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

  // Parallel counts (only executed for verified staff)
  const [
    { count: totalUsers },
    { count: totalAnimals },
    { count: totalAdoptions },
    { count: activeRescues },
    { count: activeLostPosts },
    { count: pendingReports },
  ] = await Promise.all([
    supabase.from('profiles').select('id', { count: 'exact', head: true }),
    supabase.from('animals').select('id', { count: 'exact', head: true }),
    supabase
      .from('adoption_listings')
      .select('id', { count: 'exact', head: true })
      .eq('listing_status', 'active'),
    supabase
      .from('rescue_cases')
      .select('id', { count: 'exact', head: true })
      .eq('case_status', 'open'),
    supabase
      .from('lost_found_posts')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'active'),
    supabase
      .from('content_reports')
      .select('id', { count: 'exact', head: true })
      .eq('report_status', 'pending'),
  ]);

  const metrics = [
    {
      label: 'Total Guardians & Users',
      value: totalUsers || 0,
      icon: UsersIcon,
      accent: 'from-[#2D6F55] to-[#1B4736]',
      badge: 'Community',
      tone: 'forest' as const,
      href: null,
    },
    {
      label: 'Registered Animals',
      value: totalAnimals || 0,
      icon: PawIcon,
      accent: 'from-[#66856C] to-[#245B45]',
      badge: 'Passports',
      tone: 'sage' as const,
      href: '/animals',
    },
    {
      label: 'Active Adoption Listings',
      value: totalAdoptions || 0,
      icon: HeartIcon,
      accent: 'from-[#D98769] to-[#B86548]',
      badge: 'Lawful Rehoming',
      tone: 'terracotta' as const,
      href: '/adoption',
    },
    {
      label: 'Open Rescue Emergencies',
      value: activeRescues || 0,
      icon: SirenIcon,
      accent: 'from-[#E13A3A] to-[#B91C1C]',
      badge: (activeRescues || 0) > 0 ? 'Active Triage' : 'Clear',
      tone: (activeRescues || 0) > 0 ? ('crimson' as const) : ('emerald' as const),
      href: '/rescue',
    },
    {
      label: 'Active Lost Reports',
      value: activeLostPosts || 0,
      icon: SearchIcon,
      accent: 'from-[#D98769] to-[#9B5238]',
      badge: 'Sightings',
      tone: 'amber' as const,
      href: '/lost-found',
    },
    {
      label: 'Pending Moderation Queue',
      value: pendingReports || 0,
      icon: ShieldCheckIcon,
      accent: 'from-[#C81E1E] to-[#991B1B]',
      badge: (pendingReports || 0) > 0 ? 'Needs Review' : 'Queue Clear',
      tone: (pendingReports || 0) > 0 ? ('crimson' as const) : ('emerald' as const),
      href: '/admin/reports',
    },
  ];

  const governancePrinciples = [
    {
      title: 'Wildlife Conservation & Security Act, 2026',
      body: 'Zero tolerance for unlawful trade, breeding, or commercial transfer of protected indigenous birds, reptiles, or mammals under Act No. 86 of 2026.',
      icon: ShieldCheckIcon,
      iconClass: 'text-[#245B45]',
    },
    {
      title: 'Location Privacy Invariant',
      body: 'Never disclose private street addresses or raw GPS coordinates publicly. Coarse neighborhood labels only.',
      icon: LockIcon,
      iconClass: 'text-[#B86548]',
    },
    {
      title: 'AI Guardrail Compliance',
      body: 'AI match recommendations and auto-triage are strictly advisory. Final enforcement decisions require authorized human review.',
      icon: SparklesIcon,
      iconClass: 'text-[#245B45]',
    },
    {
      title: 'Veterinary Boundary',
      body: 'Platform automated systems must never diagnose medical symptoms or prescribe dosages. Urgent cases route to accredited vets.',
      icon: StethoscopeIcon,
      iconClass: 'text-[#66856C]',
    },
  ];

  return (
    <GlassPageContainer className="space-y-7">
      <GlassHero
        eyebrow={
          <GlassBadge tone="dark" icon={<ShieldCheckIcon size={13} />}>
            Admin &amp; Moderation Shell
          </GlassBadge>
        }
        title="Platform Operations"
        description="Platform administration, community welfare governance, and moderation review queue."
        actions={
          <>
            <GlassLinkButton href="/admin/reports" variant="warm" size="md">
              <ShieldCheckIcon size={16} />
              <span>Moderation Queue ({pendingReports || 0})</span>
            </GlassLinkButton>
            <GlassLinkButton href="/admin/audit-logs" variant="glass" size="md">
              <FileTextIcon size={16} />
              <span>Audit Logs</span>
            </GlassLinkButton>
            <GlassLinkButton href="/feed" variant="glass" size="sm">
              <CompassIcon size={15} />
              <span>View Site</span>
            </GlassLinkButton>
          </>
        }
      />

      {/* Metrics Bento Grid */}
      <section
        aria-label="Platform operational metrics"
        className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3"
      >
        {metrics.map((m) => {
          const Icon = m.icon;
          const cardContent = (
            <GlassCard interactive={Boolean(m.href)} className="flex h-full flex-col justify-between">
              <div className="flex items-start justify-between gap-3">
                <span
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${m.accent} text-white shadow-md`}
                >
                  <Icon size={22} />
                </span>
                <GlassBadge tone={m.tone}>{m.badge}</GlassBadge>
              </div>

              <div className="mt-5 flex items-end justify-between gap-3">
                <div className="min-w-0">
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-[#4E5D55]">
                    {m.label}
                  </span>
                  <p className="mt-1.5 text-3xl font-black tracking-tight text-[#17211D]">
                    {m.value}
                  </p>
                </div>

                {m.href && (
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#245B45]/10 text-[#245B45] transition group-hover:translate-x-0.5 group-hover:bg-[#245B45] group-hover:text-white">
                    <ArrowRightIcon size={14} />
                  </span>
                )}
              </div>
            </GlassCard>
          );

          return m.href ? (
            <Link key={m.label} href={m.href} className="group block">
              {cardContent}
            </Link>
          ) : (
            <div key={m.label}>{cardContent}</div>
          );
        })}
      </section>

      {/* Governance Rules & Bangladesh Law Checklist */}
      <GlassCard variant="strong" padding="lg" className="space-y-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#245B45]">
              Welfare &amp; Statutory Safeguards
            </p>
            <h2 className="mt-0.5 text-xl font-extrabold text-[#17211D]">
              Platform Safety &amp; Legal Compliance Principles
            </h2>
          </div>
          <GlassBadge tone="forest" icon={<ShieldCheckIcon size={13} />}>
            Act No. 86 of 2026
          </GlassBadge>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {governancePrinciples.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="liquid-glass-subtle rounded-2xl p-5">
                <div className="flex items-center gap-2.5">
                  <Icon size={18} className={`shrink-0 ${item.iconClass}`} />
                  <h3 className="text-sm font-bold text-[#17211D]">{item.title}</h3>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[#4E5D55]">{item.body}</p>
              </div>
            );
          })}
        </div>
      </GlassCard>
    </GlassPageContainer>
  );
}
