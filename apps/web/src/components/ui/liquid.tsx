import React from 'react';
import Link from 'next/link';

export type GlassSurfaceVariant = 'default' | 'strong' | 'subtle' | 'dark' | 'warm' | 'danger';
export type GlassTone =
  | 'forest'
  | 'sage'
  | 'terracotta'
  | 'emerald'
  | 'amber'
  | 'crimson'
  | 'sky'
  | 'neutral'
  | 'dark';

const surfaceMap: Record<GlassSurfaceVariant, string> = {
  default: 'liquid-glass',
  strong: 'liquid-glass-strong',
  subtle: 'liquid-glass-subtle',
  dark: 'liquid-glass-dark text-white',
  warm: 'liquid-glass-warm',
  danger: 'liquid-glass-danger',
};

const paddingMap = {
  none: '',
  sm: 'p-4',
  md: 'p-5 sm:p-6',
  lg: 'p-6 sm:p-8',
};

export interface GlassCardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: GlassSurfaceVariant;
  interactive?: boolean;
  padding?: keyof typeof paddingMap;
}

export function GlassCard({
  variant = 'default',
  interactive = false,
  padding = 'md',
  className = '',
  children,
  ...rest
}: GlassCardProps) {
  return (
    <div
      className={`rounded-[24px] ${surfaceMap[variant]} ${interactive ? 'liquid-glass-interactive' : ''} ${paddingMap[padding]} ${className}`.trim()}
      {...rest}
    >
      {children}
    </div>
  );
}

const badgeToneMap: Record<GlassTone, string> = {
  forest: 'bg-[#245B45]/12 text-[#1B4736] border-[#245B45]/20',
  sage: 'bg-[#66856C]/14 text-[#344B39] border-[#66856C]/22',
  terracotta: 'bg-[#D98769]/16 text-[#8C4328] border-[#D98769]/30',
  emerald: 'bg-emerald-500/12 text-emerald-900 border-emerald-500/25',
  amber: 'bg-amber-500/14 text-amber-900 border-amber-500/28',
  crimson: 'bg-red-500/12 text-red-800 border-red-500/25',
  sky: 'bg-sky-500/12 text-sky-900 border-sky-500/25',
  neutral: 'bg-white/70 text-[#36453E] border-[#245B45]/12',
  dark: 'bg-white/14 text-emerald-50 border-white/20',
};

export interface GlassBadgeProps {
  tone?: GlassTone;
  icon?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

export function GlassBadge({ tone = 'forest', icon, children, className = '' }: GlassBadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold backdrop-blur-md ${badgeToneMap[tone]} ${className}`.trim()}
    >
      {icon}
      {children}
    </span>
  );
}

const btnVariantMap = {
  primary: 'liquid-btn-primary',
  glass: 'liquid-btn-glass',
  warm: 'liquid-btn-warm',
  danger: 'liquid-btn-danger',
  ghost: 'liquid-btn-ghost',
};

const btnSizeMap = {
  sm: 'px-3.5 py-1.5 text-xs',
  md: 'px-5 py-2.5 text-sm',
  lg: 'px-6 py-3 text-sm sm:text-base',
};

export interface GlassButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: keyof typeof btnVariantMap;
  size?: keyof typeof btnSizeMap;
}

export function GlassButton({
  variant = 'primary',
  size = 'md',
  className = '',
  children,
  ...rest
}: GlassButtonProps) {
  return (
    <button
      className={`liquid-btn ${btnVariantMap[variant]} ${btnSizeMap[size]} ${className}`.trim()}
      {...rest}
    >
      {children}
    </button>
  );
}

export interface GlassLinkButtonProps {
  href: string;
  variant?: keyof typeof btnVariantMap;
  size?: keyof typeof btnSizeMap;
  className?: string;
  children: React.ReactNode;
}

export function GlassLinkButton({
  href,
  variant = 'primary',
  size = 'md',
  className = '',
  children,
}: GlassLinkButtonProps) {
  return (
    <Link
      href={href}
      className={`liquid-btn ${btnVariantMap[variant]} ${btnSizeMap[size]} ${className}`.trim()}
    >
      {children}
    </Link>
  );
}

export interface GlassHeroProps {
  eyebrow?: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  tone?: 'forest' | 'emergency';
  className?: string;
}

export function GlassHero({
  eyebrow,
  title,
  description,
  actions,
  tone = 'forest',
  className = '',
}: GlassHeroProps) {
  const orbPrimary =
    tone === 'emergency'
      ? 'bg-red-500/20'
      : 'bg-emerald-400/20';
  const orbSecondary =
    tone === 'emergency'
      ? 'bg-[#D98769]/22'
      : 'bg-[#D98769]/24';

  return (
    <section
      className={`relative overflow-hidden rounded-[28px] liquid-glass-dark px-6 py-8 sm:px-9 sm:py-10 text-white ${className}`.trim()}
    >
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -top-20 -right-14 h-64 w-64 rounded-full blur-3xl ${orbPrimary}`}
      />
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -bottom-24 -left-16 h-60 w-60 rounded-full blur-3xl ${orbSecondary}`}
      />
      <div className="relative z-10 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <div className="max-w-2xl">
          {eyebrow && <div className="mb-3">{eyebrow}</div>}
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-4xl leading-[1.15]">
            {title}
          </h1>
          {description && (
            <p className="mt-3 text-sm sm:text-base text-emerald-50/85 leading-relaxed">
              {description}
            </p>
          )}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-3 shrink-0">{actions}</div>}
      </div>
    </section>
  );
}

export interface GlassEmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}

export function GlassEmptyState({ icon, title, description, action }: GlassEmptyStateProps) {
  return (
    <GlassCard variant="default" padding="lg" className="text-center border-dashed border-[#245B45]/20">
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-[20px] bg-gradient-to-br from-[#E5F0EA] to-white/90 text-[#245B45] shadow-inner border border-white/80">
        {icon}
      </div>
      <h2 className="mt-4 text-lg font-bold text-[#17211D]">{title}</h2>
      <p className="mx-auto mt-1.5 max-w-md text-sm text-[#4E5D55] leading-relaxed">{description}</p>
      {action && <div className="mt-6 flex justify-center">{action}</div>}
    </GlassCard>
  );
}

export interface GlassAlertProps {
  tone?: 'info' | 'success' | 'warning' | 'danger' | 'wildlife';
  icon?: React.ReactNode;
  title?: string;
  children: React.ReactNode;
  className?: string;
}

const alertStyleMap = {
  info: 'liquid-glass-subtle border-sky-400/30 text-sky-950',
  success: 'liquid-glass-subtle border-emerald-400/35 bg-emerald-50/70 text-emerald-950',
  warning: 'liquid-glass-warm text-[#5B2E1E]',
  danger: 'liquid-glass-danger text-red-950',
  wildlife: 'liquid-glass-dark text-emerald-50',
};

export function GlassAlert({
  tone = 'info',
  icon,
  title,
  children,
  className = '',
}: GlassAlertProps) {
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={`rounded-2xl p-4 text-xs sm:text-sm leading-relaxed flex items-start gap-3 ${alertStyleMap[tone]} ${className}`.trim()}
    >
      {icon && <div className="mt-0.5 shrink-0">{icon}</div>}
      <div className="min-w-0 flex-1">
        {title && <p className="font-bold mb-0.5">{title}</p>}
        <div>{children}</div>
      </div>
    </div>
  );
}

export function GlassPageContainer({
  children,
  size = 'default',
  className = '',
}: {
  children: React.ReactNode;
  size?: 'narrow' | 'medium' | 'default';
  className?: string;
}) {
  const maxW =
    size === 'narrow' ? 'max-w-2xl' : size === 'medium' ? 'max-w-4xl' : 'max-w-6xl';
  return (
    <main className={`mx-auto w-full ${maxW} px-4 sm:px-6 pt-5 pb-28 lg:pb-16 ${className}`.trim()}>
      {children}
    </main>
  );
}
