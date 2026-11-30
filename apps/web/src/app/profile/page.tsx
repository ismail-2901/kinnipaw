'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  GlassAlert,
  GlassBadge,
  GlassButton,
  GlassCard,
  GlassHero,
  GlassLinkButton,
  GlassPageContainer,
} from '@/components/ui/liquid';
import {
  AlertTriangleIcon,
  CheckCircleIcon,
  LockIcon,
  LogInIcon,
  PawIcon,
  ShieldCheckIcon,
} from '@/components/ui/icons';

interface ProfileData {
  id: string;
  username: string;
  display_name: string;
  bio: string | null;
  city: string | null;
  area_label: string | null;
  preferred_locale: 'en' | 'bn';
  account_status: string;
}

export default function ProfileSettingsPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [unauthenticated, setUnauthenticated] = useState(false);

  const [displayName, setDisplayName] = useState('');
  const [bio, setBio] = useState('');
  const [city, setCity] = useState('');
  const [areaLabel, setAreaLabel] = useState('');
  const [locale, setLocale] = useState<'en' | 'bn'>('en');

  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);

  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/api/v1/profiles')
      .then(async (res) => {
        if (res.status === 401) {
          if (active) setUnauthenticated(true);
          return;
        }
        const json = await res.json().catch(() => null);
        if (active && res.ok && json?.data) {
          const p = json.data as ProfileData;
          setProfile(p);
          setDisplayName(p.display_name || '');
          setBio(p.bio || '');
          setCity(p.city || '');
          setAreaLabel(p.area_label || '');
          setLocale(p.preferred_locale === 'bn' ? 'bn' : 'en');
        }
      })
      .catch(() => {
        if (active) setStatusMsg({ tone: 'danger', text: 'Could not load your profile right now.' });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/v1/profiles', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          display_name: displayName.trim(),
          bio: bio.trim() || null,
          city: city.trim() || null,
          area_label: areaLabel.trim() || null,
          preferred_locale: locale,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setStatusMsg({ tone: 'danger', text: json?.error?.message || 'Failed to save changes.' });
      } else {
        setProfile(json.data);
        setStatusMsg({ tone: 'success', text: 'Profile updated successfully.' });
        router.refresh();
      }
    } catch {
      setStatusMsg({ tone: 'danger', text: 'Network error while saving profile.' });
    } finally {
      setSaving(false);
    }
  };

  const handleDeactivateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (deleteConfirmText.trim().toUpperCase() !== 'DELETE') return;
    setDeleting(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/v1/auth/delete-account', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirm: true, confirm_text: 'DELETE' }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setStatusMsg({
          tone: 'danger',
          text: json?.error?.message || 'Unable to deactivate account right now.',
        });
        setDeleting(false);
      } else {
        router.push('/');
        router.refresh();
      }
    } catch {
      setStatusMsg({ tone: 'danger', text: 'Network error while deactivating account.' });
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <GlassPageContainer size="medium" className="space-y-6">
        <div className="h-36 rounded-[28px] liquid-glass liquid-skeleton" />
        <div className="h-72 rounded-[24px] liquid-glass liquid-skeleton" />
      </GlassPageContainer>
    );
  }

  if (unauthenticated) {
    return (
      <GlassPageContainer size="narrow" className="py-12">
        <GlassCard variant="strong" padding="lg" className="text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#245B45]/10 text-[#245B45]">
            <LockIcon size={24} />
          </div>
          <h1 className="mt-4 text-xl font-black text-[#17211D]">Sign in to manage your profile</h1>
          <p className="mt-2 text-sm text-[#4E5D55]">
            Update your guardian display name, coarse neighborhood label, language preference, and privacy controls.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <GlassLinkButton href="/sign-in" variant="primary">
              <LogInIcon size={16} />
              <span>Sign In</span>
            </GlassLinkButton>
            <GlassLinkButton href="/sign-up" variant="glass">
              Create Account
            </GlassLinkButton>
          </div>
        </GlassCard>
      </GlassPageContainer>
    );
  }

  return (
    <GlassPageContainer size="medium" className="space-y-6">
      <GlassHero
        eyebrow={
          <GlassBadge tone="dark" icon={<PawIcon size={13} />}>
            Guardian Account &amp; Privacy
          </GlassBadge>
        }
        title={profile?.display_name || 'My Profile'}
        description="Manage your public guardian profile, coarse area display, and self-service data controls."
        actions={
          <GlassLinkButton href="/animals" variant="glass" size="sm">
            My Animals
          </GlassLinkButton>
        }
      />

      {statusMsg && (
        <GlassAlert
          tone={statusMsg.tone}
          icon={
            statusMsg.tone === 'success' ? (
              <CheckCircleIcon size={16} />
            ) : (
              <AlertTriangleIcon size={16} />
            )
          }
        >
          {statusMsg.text}
        </GlassAlert>
      )}

      <GlassCard variant="strong" padding="lg">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-extrabold text-[#17211D]">Profile Information</h2>
          {profile?.username && (
            <GlassBadge tone="sage">@{profile.username}</GlassBadge>
          )}
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="profile-display-name" className="block text-xs font-bold uppercase tracking-wider text-[#36453E] mb-1.5">
                Display Name
              </label>
              <input
                id="profile-display-name"
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="liquid-input"
              />
            </div>

            <div>
              <label htmlFor="profile-locale" className="block text-xs font-bold uppercase tracking-wider text-[#36453E] mb-1.5">
                Preferred Language
              </label>
              <select
                id="profile-locale"
                value={locale}
                onChange={(e) => setLocale(e.target.value as 'en' | 'bn')}
                className="liquid-input"
              >
                <option value="en">English (en)</option>
                <option value="bn">বাংলা / Bangla (bn)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="profile-city" className="block text-xs font-bold uppercase tracking-wider text-[#36453E] mb-1.5">
                City
              </label>
              <input
                id="profile-city"
                type="text"
                maxLength={80}
                placeholder="e.g. Dhaka"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="liquid-input"
              />
            </div>

            <div>
              <label htmlFor="profile-area" className="block text-xs font-bold uppercase tracking-wider text-[#36453E] mb-1.5">
                Coarse Neighborhood Label (Public)
              </label>
              <input
                id="profile-area"
                type="text"
                maxLength={120}
                placeholder="e.g. Dhanmondi, Dhaka (never exact home address)"
                value={areaLabel}
                onChange={(e) => setAreaLabel(e.target.value)}
                className="liquid-input"
              />
            </div>
          </div>

          <div>
            <label htmlFor="profile-bio" className="block text-xs font-bold uppercase tracking-wider text-[#36453E] mb-1.5">
              Bio
            </label>
            <textarea
              id="profile-bio"
              rows={3}
              maxLength={500}
              placeholder="Tell the community about your experience caring for animals..."
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="liquid-input"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <span className="inline-flex items-center gap-1.5 text-xs text-[#4E5D55]">
              <ShieldCheckIcon size={14} className="text-[#245B45]" />
              Never enter street numbers or private phone numbers in public fields.
            </span>
            <GlassButton type="submit" variant="primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save Changes'}
            </GlassButton>
          </div>
        </form>
      </GlassCard>

      {/* Self-Service Account Deactivation (Privacy Policy compliance) */}
      <GlassCard variant="danger" padding="lg">
        <div className="flex items-start gap-3">
          <AlertTriangleIcon size={20} className="text-red-700 shrink-0 mt-0.5" />
          <div className="min-w-0 flex-1 space-y-3">
            <div>
              <h2 className="text-base font-extrabold text-red-950">Deactivate Account &amp; Remove Device Tokens</h2>
              <p className="mt-1 text-xs text-red-900/90 leading-relaxed">
                This anonymizes your public profile details, removes registered push notification tokens, logs an audit entry, and signs you out. Type <strong>DELETE</strong> to confirm.
              </p>
            </div>
            <form onSubmit={handleDeactivateAccount} className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                aria-label="Type DELETE to confirm account deactivation"
                placeholder="Type DELETE to confirm"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                className="liquid-input sm:max-w-xs"
              />
              <GlassButton
                type="submit"
                variant="danger"
                disabled={deleting || deleteConfirmText.trim().toUpperCase() !== 'DELETE'}
              >
                {deleting ? 'Deactivating...' : 'Deactivate My Account'}
              </GlassButton>
            </form>
          </div>
        </div>
      </GlassCard>
    </GlassPageContainer>
  );
}
