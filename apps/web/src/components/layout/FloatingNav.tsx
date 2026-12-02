'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import {
  BellIcon,
  CompassIcon,
  HeartIcon,
  LogInIcon,
  LogOutIcon,
  MenuIcon,
  MessageCircleIcon,
  PawIcon,
  SearchIcon,
  ShieldCheckIcon,
  SirenIcon,
  SparklesIcon,
  StethoscopeIcon,
  XIcon,
} from '@/components/ui/icons';

interface AuthSummary {
  id: string;
  email?: string;
  displayName?: string;
  isStaff?: boolean;
}

const PRIMARY_LINKS = [
  { href: '/feed', label: 'Feed', icon: CompassIcon },
  { href: '/adoption', label: 'Adopt', icon: HeartIcon },
  { href: '/animals', label: 'Animals', icon: PawIcon },
  { href: '/lost-found', label: 'Lost & Found', icon: SearchIcon },
  { href: '/rescue', label: 'Rescue', icon: SirenIcon },
  { href: '/providers', label: 'Providers', icon: StethoscopeIcon },
  { href: '/care-assistant', label: 'AI Care', icon: SparklesIcon },
] as const;

const MOBILE_DOCK_LINKS = [
  { href: '/feed', label: 'Feed', icon: CompassIcon },
  { href: '/adoption', label: 'Adopt', icon: HeartIcon },
  { href: '/rescue', label: 'Rescue', icon: SirenIcon },
  { href: '/animals', label: 'Animals', icon: PawIcon },
] as const;

const STAFF_ROLES = new Set(['moderator', 'admin', 'super_admin']);

export function FloatingNav() {
  const pathname = usePathname();
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [user, setUser] = useState<AuthSummary | null>(null);
  const [authLoaded, setAuthLoaded] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    let mounted = true;

    const hydrateUser = async (
      authUser: { id: string; email?: string; user_metadata?: Record<string, unknown> } | null
    ) => {
      if (!mounted) return;
      if (!authUser) {
        setUser(null);
        setAuthLoaded(true);
        return;
      }

      let isStaff = false;
      try {
        const { data: roleRows } = await supabase
          .from('user_role_assignments')
          .select('role:roles(name)')
          .eq('user_id', authUser.id);

        isStaff = (roleRows ?? []).some((row: { role?: { name?: string } | Array<{ name?: string }> | null }) => {
          const r = Array.isArray(row.role) ? row.role[0] : row.role;
          return r?.name ? STAFF_ROLES.has(r.name) : false;
        });
      } catch {
        // Non-blocking fallback
      }

      if (!mounted) return;
      setUser({
        id: authUser.id,
        email: authUser.email,
        displayName:
          (authUser.user_metadata?.display_name as string | undefined) ||
          authUser.email?.split('@')[0],
        isStaff,
      });
      setAuthLoaded(true);
    };

    supabase.auth
      .getUser()
      .then(({ data }) => hydrateUser(data.user))
      .catch(() => {
        if (mounted) {
          setUser(null);
          setAuthLoaded(true);
        }
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      void hydrateUser(session?.user ?? null);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [supabase]);

  // Escape key & scroll lock for mobile drawer dialog
  useEffect(() => {
    if (!drawerOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [drawerOpen]);

  const handleSignOut = async () => {
    try {
      await supabase.auth.signOut();
    } finally {
      setDrawerOpen(false);
      router.push('/');
      router.refresh();
    }
  };

  const isActive = (href: string) =>
    pathname === href || (href !== '/' && pathname.startsWith(`${href}/`));

  const initial = (user?.displayName?.[0] || user?.email?.[0] || 'K').toUpperCase();

  return (
    <>
      {/* Desktop & Mobile Top Floating Liquid Pill Header */}
      <header className="sticky top-2.5 sm:top-3 z-50 mx-auto w-full max-w-6xl px-3 sm:px-6">
        <div className="liquid-glass-strong flex w-full items-center justify-between gap-1.5 xl:gap-2 rounded-full px-2 py-1.5 sm:px-3">
          {/* Brand Capsule */}
          <Link
            href="/"
            className="flex items-center gap-2 rounded-full py-0.5 pl-0.5 pr-2 transition hover:bg-white/60 shrink-0"
            aria-label="KINNIPAW Home"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-[#2E7358] via-[#245B45] to-[#173D2E] text-white shadow-[0_6px_16px_-4px_rgba(36,91,69,0.55),inset_0_1px_0_rgba(255,255,255,0.3)]">
              <PawIcon size={16} />
            </span>
            <span className="text-sm sm:text-base font-black tracking-tight text-[#17211D]">
              KINNI<span className="text-[#245B45]">PAW</span>
            </span>
          </Link>

          {/* Center Segmented Liquid Pill Nav (Desktop) */}
          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-0.5 rounded-full bg-[#245B45]/[0.055] p-1 border border-white/70 shadow-inner min-w-0"
          >
            {PRIMARY_LINKS.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              const isRescue = item.href === '/rescue';
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={`flex items-center gap-1 xl:gap-1.5 whitespace-nowrap rounded-full px-2 xl:px-2.5 py-1.5 text-[11px] xl:text-xs font-semibold transition-all duration-200 ${
                    active
                      ? isRescue
                        ? 'bg-gradient-to-b from-[#E13A3A] to-[#C81E1E] text-white shadow-[0_6px_14px_-4px_rgba(220,38,38,0.45),inset_0_1px_0_rgba(255,255,255,0.3)]'
                        : 'bg-white/95 text-[#1B4736] shadow-[0_4px_12px_-4px_rgba(23,33,29,0.14),inset_0_1px_0_rgba(255,255,255,1)]'
                      : 'text-[#36453E] hover:text-[#1B4736] hover:bg-white/60'
                  }`}
                >
                  <Icon size={13} className={`shrink-0 ${isRescue && !active ? 'text-red-600' : ''}`} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right Utility & Auth Capsules */}
          <div className="flex items-center gap-1 xl:gap-1.5 shrink-0">
            <Link
              href="/messages"
              aria-label="Messages"
              title="Messages"
              className={`hidden sm:flex h-8 w-8 items-center justify-center rounded-full border transition ${
                isActive('/messages')
                  ? 'bg-[#245B45] text-white border-[#245B45] shadow-sm'
                  : 'bg-white/70 text-[#252A27] border-white/80 hover:bg-white hover:text-[#245B45]'
              }`}
            >
              <MessageCircleIcon size={15} />
            </Link>

            <Link
              href="/notifications"
              aria-label="Notifications"
              title="Notifications"
              className={`hidden sm:flex h-8 w-8 items-center justify-center rounded-full border transition ${
                isActive('/notifications')
                  ? 'bg-[#245B45] text-white border-[#245B45] shadow-sm'
                  : 'bg-white/70 text-[#252A27] border-white/80 hover:bg-white hover:text-[#245B45]'
              }`}
            >
              <BellIcon size={15} />
            </Link>

            {user?.isStaff && (
              <Link
                href="/admin"
                aria-label="Admin & Moderation"
                title="Admin & Moderation"
                className={`hidden sm:flex h-8 w-8 items-center justify-center rounded-full border transition ${
                  isActive('/admin')
                    ? 'bg-[#245B45] text-white border-[#245B45] shadow-sm'
                    : 'bg-white/70 text-[#252A27] border-white/80 hover:bg-white hover:text-[#245B45]'
                }`}
              >
                <ShieldCheckIcon size={15} />
              </Link>
            )}

            {!authLoaded ? (
              <div className="h-8 w-20 rounded-full liquid-skeleton" aria-hidden="true" />
            ) : user ? (
              <div className="flex items-center gap-1 rounded-full bg-white/80 border border-white/90 pl-1 pr-1.5 py-0.5 shadow-sm">
                <Link
                  href="/profile"
                  className="flex items-center gap-1.5 rounded-full pr-1 hover:opacity-85 transition"
                  title="Profile & Settings"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-[#D98769] to-[#B86548] text-xs font-bold text-white shadow-inner">
                    {initial}
                  </span>
                  <span className="hidden xl:inline max-w-[84px] truncate text-xs font-semibold text-[#17211D]">
                    {user.displayName}
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={handleSignOut}
                  aria-label="Sign out"
                  title="Sign out"
                  className="flex h-7 w-7 items-center justify-center rounded-full text-[#4E5D55] hover:bg-red-50 hover:text-red-700 transition cursor-pointer"
                >
                  <LogOutIcon size={14} />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-1.5">
                <Link
                  href="/sign-in"
                  className="liquid-btn liquid-btn-glass whitespace-nowrap px-3 py-1.5 text-xs"
                >
                  <LogInIcon size={13} className="shrink-0" />
                  <span>Sign In</span>
                </Link>
                <Link
                  href="/sign-up"
                  className="hidden sm:inline-flex liquid-btn liquid-btn-primary whitespace-nowrap px-3.5 py-1.5 text-xs"
                >
                  Join Free
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Telegram iOS-Style Floating Bottom Liquid Glass Dock (Mobile & Tablet < lg) */}
      <nav
        aria-label="Mobile dock navigation"
        className="lg:hidden fixed bottom-3 inset-x-3 z-50 mx-auto max-w-md"
      >
        <div className="liquid-glass-strong flex items-center justify-between gap-0.5 rounded-[28px] px-1.5 py-1.5">
          {MOBILE_DOCK_LINKS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            const isRescue = item.href === '/rescue';
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setDrawerOpen(false)}
                aria-current={active ? 'page' : undefined}
                className={`flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl px-1 py-1.5 text-[10px] font-semibold transition-all duration-200 ${
                  active
                    ? isRescue
                      ? 'bg-red-600 text-white shadow-sm'
                      : 'bg-[#245B45] text-white shadow-sm'
                    : 'text-[#36453E] hover:bg-white/60'
                }`}
              >
                <Icon size={18} className="shrink-0" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setDrawerOpen((prev) => !prev)}
            aria-expanded={drawerOpen}
            aria-controls="kinnipaw-mobile-drawer"
            aria-label={drawerOpen ? 'Close ecosystem menu' : 'Open ecosystem menu'}
            className={`flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl px-1 py-1.5 text-[10px] font-semibold transition-all duration-200 cursor-pointer ${
              drawerOpen ? 'bg-white/90 text-[#245B45] ring-1 ring-[#245B45]/20' : 'text-[#36453E] hover:bg-white/60'
            }`}
          >
            {drawerOpen ? <XIcon size={18} className="shrink-0" /> : <MenuIcon size={18} className="shrink-0" />}
            <span className="truncate">More</span>
          </button>
        </div>
      </nav>

      {/* Frosted Liquid Glass Sheet Drawer for Mobile "More" */}
      {drawerOpen && (
        <div
          id="kinnipaw-mobile-drawer"
          role="dialog"
          aria-modal="true"
          aria-label="Explore KINNIPAW navigation"
          className="lg:hidden fixed inset-0 z-[60] flex items-end justify-center bg-[#17211D]/25 backdrop-blur-sm p-3 pb-24"
        >
          <div
            className="fixed inset-0"
            aria-hidden="true"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="relative z-10 w-full max-w-md rounded-[28px] liquid-glass-strong p-5">
            <div className="mb-4 flex items-center justify-between">
              <span className="text-sm font-bold text-[#17211D]">Explore KINNIPAW</span>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close menu"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/80 text-[#252A27] cursor-pointer"
              >
                <XIcon size={16} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {[
                { href: '/lost-found', label: 'Lost & Found', icon: SearchIcon },
                { href: '/providers', label: 'Care Providers', icon: StethoscopeIcon },
                { href: '/care-assistant', label: 'AI Care Guide', icon: SparklesIcon },
                { href: '/messages', label: 'Messages', icon: MessageCircleIcon },
                { href: '/notifications', label: 'Notifications', icon: BellIcon },
                ...(user
                  ? [{ href: '/profile', label: 'My Profile', icon: PawIcon }]
                  : []),
                ...(user?.isStaff
                  ? [{ href: '/admin', label: 'Admin Console', icon: ShieldCheckIcon }]
                  : []),
              ].map((item) => {
                const Icon = item.icon;
                const active = isActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setDrawerOpen(false)}
                    aria-current={active ? 'page' : undefined}
                    className={`flex items-center gap-2 rounded-2xl px-3 py-2.5 text-[11px] sm:text-xs font-semibold transition min-w-0 ${
                      active
                        ? 'bg-[#245B45] text-white shadow-sm'
                        : 'bg-white/80 text-[#17211D] border border-white/80 hover:bg-white'
                    }`}
                  >
                    <Icon size={16} className="shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </div>

            <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#245B45]/10 pt-4">
              {user ? (
                <>
                  <Link
                    href="/profile"
                    onClick={() => setDrawerOpen(false)}
                    className="min-w-0 flex-1"
                  >
                    <p className="text-xs font-bold text-[#17211D] truncate">{user.displayName}</p>
                    <p className="text-[11px] text-[#4E5D55] truncate">{user.email}</p>
                  </Link>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="liquid-btn liquid-btn-danger px-3.5 py-1.5 text-xs shrink-0"
                  >
                    <LogOutIcon size={14} />
                    <span>Sign Out</span>
                  </button>
                </>
              ) : (
                <div className="flex w-full gap-2">
                  <Link
                    href="/sign-in"
                    onClick={() => setDrawerOpen(false)}
                    className="liquid-btn liquid-btn-glass flex-1 py-2 text-xs"
                  >
                    Sign In
                  </Link>
                  <Link
                    href="/sign-up"
                    onClick={() => setDrawerOpen(false)}
                    className="liquid-btn liquid-btn-primary flex-1 py-2 text-xs"
                  >
                    Register Free
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
