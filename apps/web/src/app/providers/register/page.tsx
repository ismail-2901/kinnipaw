'use client';

import React, { useState } from 'react';
import Link from 'next/link';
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
  ArrowLeftIcon,
  LogInIcon,
  SendIcon,
  ShieldCheckIcon,
  StethoscopeIcon,
} from '@/components/ui/icons';

type ProviderType =
  | 'veterinarian'
  | 'clinic'
  | 'groomer'
  | 'trainer'
  | 'boarding'
  | 'other';

const PROVIDER_TYPES: Array<{ value: ProviderType; label: string }> = [
  { value: 'veterinarian', label: 'Veterinarian' },
  { value: 'clinic', label: 'Clinic / Animal Hospital' },
  { value: 'groomer', label: 'Animal Groomer' },
  { value: 'trainer', label: 'Animal Trainer / Behaviorist' },
  { value: 'boarding', label: 'Boarding / Daycare' },
  { value: 'other', label: 'Other Animal Care Specialist' },
];

interface ProviderCreateResponse {
  data?: { id: string };
  error?: { code?: string; message?: string };
}

export default function RegisterProviderPage() {
  const router = useRouter();
  const [providerType, setProviderType] = useState<ProviderType>('veterinarian');
  const [publicName, setPublicName] = useState('');
  const [publicAddress, setPublicAddress] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [requiresSignIn, setRequiresSignIn] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = publicName.trim();
    if (trimmedName.length < 2) {
      setError('Practice or professional name must be at least 2 characters.');
      return;
    }

    setLoading(true);
    setError(null);
    setRequiresSignIn(false);

    try {
      const payload = {
        provider_type: providerType,
        public_name: trimmedName,
        public_address: publicAddress.trim() || undefined,
        description: description.trim() || undefined,
      };

      const res = await fetch('/api/v1/providers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      let json: ProviderCreateResponse | null = null;
      try {
        json = (await res.json()) as ProviderCreateResponse;
      } catch {
        json = null;
      }

      if (res.status === 401) {
        setRequiresSignIn(true);
        setError('Please sign in to register your care provider profile.');
        return;
      }

      if (!res.ok || !json?.data?.id) {
        throw new Error(json?.error?.message || 'Unable to register provider profile.');
      }

      router.push(`/providers/${json.data.id}`);
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Submission failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <GlassPageContainer size="medium" className="space-y-6">
      <div>
        <Link href="/providers" className="liquid-pill text-xs">
          <ArrowLeftIcon size={14} />
          <span>Back to Care Providers</span>
        </Link>
      </div>

      <GlassHero
        eyebrow={
          <GlassBadge tone="dark" icon={<StethoscopeIcon size={13} />}>
            Professional Care Network
          </GlassBadge>
        }
        title="Register as an Animal Care Provider"
        description="List your veterinary clinic, grooming studio, training practice, or boarding service so animal guardians across Bangladesh can reach ethical care."
      />

      <GlassAlert
        tone="wildlife"
        icon={<ShieldCheckIcon size={18} className="text-emerald-300" />}
        title="Verification & Ethical Practice Standard"
      >
        New provider profiles start with an Unverified status until KINNIPAW staff review licensing
        and practice credentials. All listed providers must adhere to humane care and the Wildlife
        (Conservation and Security) Act, 2026 (Act No. 86 of 2026).
      </GlassAlert>

      <GlassCard variant="strong" padding="lg">
        <form onSubmit={handleSubmit} className="space-y-6">
          {requiresSignIn && (
            <GlassAlert
              tone="warning"
              icon={<LogInIcon size={17} className="text-[#8C4328]" />}
              title="Sign in required"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <span>You need an active KINNIPAW account to create a care provider listing.</span>
                <GlassLinkButton href="/sign-in" variant="primary" size="sm">
                  <LogInIcon size={14} />
                  <span>Sign In</span>
                </GlassLinkButton>
              </div>
            </GlassAlert>
          )}

          {error && !requiresSignIn && (
            <GlassAlert tone="danger" icon={<AlertTriangleIcon size={16} />}>
              {error}
            </GlassAlert>
          )}

          <div>
            <label
              htmlFor="providerType"
              className="block text-xs font-bold uppercase tracking-wider text-[#36453E] mb-1.5"
            >
              Care Specialty
            </label>
            <select
              id="providerType"
              value={providerType}
              onChange={(e) => setProviderType(e.target.value as ProviderType)}
              required
              className="liquid-input"
            >
              {PROVIDER_TYPES.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="publicName"
              className="block text-xs font-bold uppercase tracking-wider text-[#36453E] mb-1.5"
            >
              Public Clinic or Professional Name
            </label>
            <input
              id="publicName"
              type="text"
              minLength={2}
              maxLength={100}
              required
              placeholder="e.g. Dhanmondi Veterinary & Animal Wellness Clinic"
              value={publicName}
              onChange={(e) => setPublicName(e.target.value)}
              className="liquid-input"
            />
          </div>

          <div>
            <label
              htmlFor="publicAddress"
              className="block text-xs font-bold uppercase tracking-wider text-[#36453E] mb-1.5"
            >
              Public Clinic / Practice Area
            </label>
            <input
              id="publicAddress"
              type="text"
              maxLength={255}
              placeholder="e.g. Road 8A, Dhanmondi, Dhaka (public business location only)"
              value={publicAddress}
              onChange={(e) => setPublicAddress(e.target.value)}
              className="liquid-input"
            />
            <p className="mt-1.5 text-[11px] text-[#4E5D55]">
              Enter a public clinic address or service neighborhood only — never a private home
              address.
            </p>
          </div>

          <div>
            <label
              htmlFor="providerDescription"
              className="block text-xs font-bold uppercase tracking-wider text-[#36453E] mb-1.5"
            >
              Practice Overview &amp; Species Served
            </label>
            <textarea
              id="providerDescription"
              rows={4}
              maxLength={2000}
              placeholder="Describe your services, domestic species treated (cats, dogs, birds, rabbits, livestock), consultation hours, and emergency availability..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="liquid-input"
            />
          </div>

          <GlassButton
            type="submit"
            variant="primary"
            size="lg"
            disabled={loading}
            className="w-full"
          >
            <SendIcon size={16} />
            <span>{loading ? 'Creating Provider Profile...' : 'Register Provider Profile'}</span>
          </GlassButton>
        </form>
      </GlassCard>
    </GlassPageContainer>
  );
}
