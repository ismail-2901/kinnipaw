'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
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
  CheckCircleIcon,
  HeartIcon,
  LockIcon,
  LogInIcon,
  SendIcon,
} from '@/components/ui/icons';

export default function ApplyAdoptionPage() {
  const params = useParams();
  const rawId = params?.id;
  const listingId = Array.isArray(rawId) ? (rawId[0] ?? '') : (rawId ?? '');
  const router = useRouter();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [requiresAuth, setRequiresAuth] = useState(false);
  const [success, setSuccess] = useState(false);

  const [housingType, setHousingType] = useState('apartment');
  const [hasSecureOutdoorSpace, setHasSecureOutdoorSpace] = useState('yes');
  const [currentPets, setCurrentPets] = useState('');
  const [experience, setExperience] = useState('');
  const [phone, setPhone] = useState('');
  const [agreeTerms, setAgreeTerms] = useState(false);

  const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) {
        clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!listingId) {
      setError('Invalid adoption listing link. Please return to the adoption catalog.');
      return;
    }

    if (!agreeTerms) {
      setError('Please agree to the responsible care commitments.');
      return;
    }

    setLoading(true);
    setError(null);
    setRequiresAuth(false);

    try {
      const payload = {
        listing_id: listingId,
        answers: {
          housing_type: housingType,
          has_secure_outdoor_space: hasSecureOutdoorSpace,
          current_pets: currentPets,
          experience,
          phone,
        },
      };

      const res = await fetch('/api/v1/adoption/applications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      let json: { error?: { message?: string }; data?: unknown } | null = null;
      try {
        json = (await res.json()) as { error?: { message?: string }; data?: unknown };
      } catch {
        json = null;
      }

      if (!res.ok) {
        if (res.status === 401) {
          setRequiresAuth(true);
          setError('Please sign in to submit an adoption application.');
          return;
        }
        throw new Error(
          json?.error?.message || `Failed to submit application (HTTP ${res.status})`
        );
      }

      setSuccess(true);
      if (redirectTimerRef.current) {
        clearTimeout(redirectTimerRef.current);
      }
      redirectTimerRef.current = setTimeout(() => {
        router.push(`/adoption/${listingId}`);
      }, 2500);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Submission failed';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const backHref = listingId ? `/adoption/${listingId}` : '/adoption';

  return (
    <GlassPageContainer size="medium" className="space-y-6">
      <div>
        <Link href={backHref} className="liquid-pill">
          <ArrowLeftIcon size={15} />
          <span>Cancel and return to listing</span>
        </Link>
      </div>

      <GlassHero
        eyebrow={
          <GlassBadge tone="dark" icon={<HeartIcon size={13} />}>
            Responsible Adoption Screening
          </GlassBadge>
        }
        title="Adoption Application"
        description="Please answer honestly to help ensure a safe, lifelong match for this animal."
      />

      {success ? (
        <GlassCard variant="strong" padding="lg" className="space-y-4 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-[20px] border border-white/85 bg-gradient-to-br from-[#E5F0EA] to-white text-[#245B45] shadow-inner">
            <CheckCircleIcon size={32} />
          </div>
          <h2 className="text-xl font-extrabold text-[#17211D]">Application Submitted!</h2>
          <p className="mx-auto max-w-md text-sm leading-relaxed text-[#4E5D55]">
            Your application has been received by the guardian. You will be redirected shortly.
          </p>
          <div className="pt-2">
            <GlassLinkButton href={backHref} variant="glass" size="md">
              <ArrowLeftIcon size={15} />
              <span>Return to Listing</span>
            </GlassLinkButton>
          </div>
        </GlassCard>
      ) : (
        <GlassCard variant="strong" padding="lg">
          <form onSubmit={handleSubmit} className="space-y-5">
            {requiresAuth ? (
              <GlassAlert
                tone="warning"
                icon={<LockIcon size={18} className="text-[#8C4328]" />}
                title="Sign in required to apply"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <span>
                    Please sign in with your KINNIPAW account so the guardian can privately review
                    and respond to your adoption application.
                  </span>
                  <GlassLinkButton
                    href="/sign-in"
                    variant="primary"
                    size="sm"
                    className="shrink-0 self-start sm:self-auto"
                  >
                    <LogInIcon size={14} />
                    <span>Sign In</span>
                  </GlassLinkButton>
                </div>
              </GlassAlert>
            ) : (
              error && (
                <GlassAlert
                  tone="danger"
                  icon={<AlertTriangleIcon size={18} className="text-red-600" />}
                >
                  {error}
                </GlassAlert>
              )
            )}

            <div>
              <label
                htmlFor="housingType"
                className="block text-xs font-bold uppercase tracking-wide text-[#17211D]"
              >
                Housing Type
              </label>
              <select
                id="housingType"
                value={housingType}
                onChange={(e) => setHousingType(e.target.value)}
                className="liquid-input mt-1.5"
              >
                <option value="apartment">Apartment / Flat</option>
                <option value="house_with_yard">Independent House with Yard</option>
                <option value="house_without_yard">House without Yard</option>
                <option value="other">Other</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="hasSecureOutdoorSpace"
                className="block text-xs font-bold uppercase tracking-wide text-[#17211D]"
              >
                Do you have secure balconies or fences to prevent accidents/escapes?
              </label>
              <select
                id="hasSecureOutdoorSpace"
                value={hasSecureOutdoorSpace}
                onChange={(e) => setHasSecureOutdoorSpace(e.target.value)}
                className="liquid-input mt-1.5"
              >
                <option value="yes">Yes, fully secured</option>
                <option value="partially">
                  Partially secured / Will secure before adoption
                </option>
                <option value="no">No</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="currentPets"
                className="block text-xs font-bold uppercase tracking-wide text-[#17211D]"
              >
                Other pets currently in your home
              </label>
              <input
                id="currentPets"
                type="text"
                placeholder="e.g. 1 vaccinated cat, 0 dogs"
                value={currentPets}
                onChange={(e) => setCurrentPets(e.target.value)}
                className="liquid-input mt-1.5"
              />
            </div>

            <div>
              <label
                htmlFor="experience"
                className="block text-xs font-bold uppercase tracking-wide text-[#17211D]"
              >
                Your experience caring for animals
              </label>
              <textarea
                id="experience"
                rows={3}
                placeholder="Briefly describe your past experience or how you plan to care for this companion..."
                value={experience}
                onChange={(e) => setExperience(e.target.value)}
                required
                className="liquid-input mt-1.5 min-h-[100px] resize-y"
              />
            </div>

            <div>
              <label
                htmlFor="phone"
                className="block text-xs font-bold uppercase tracking-wide text-[#17211D]"
              >
                Contact Phone Number
              </label>
              <input
                id="phone"
                type="tel"
                placeholder="+880 1700-000000"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
                className="liquid-input mt-1.5"
              />
            </div>

            <GlassAlert
              tone="info"
              icon={<LockIcon size={16} className="text-sky-700" />}
            >
              Your contact number and screening answers are protected by Row-Level Security and
              shared only with this animal&apos;s guardian.
            </GlassAlert>

            <div className="liquid-glass-warm flex items-start gap-3 rounded-2xl p-4">
              <input
                type="checkbox"
                id="agree"
                checked={agreeTerms}
                onChange={(e) => setAgreeTerms(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 rounded border-[#245B45]/30 accent-[#245B45]"
              />
              <label
                htmlFor="agree"
                className="cursor-pointer text-xs leading-relaxed text-[#17211D]/90"
              >
                I commit to providing lifelong care, proper nutrition, and routine veterinary
                vaccinations. I certify that this adoption is not for commercial breeding,
                resale, or illegal trade.
              </label>
            </div>

            <GlassButton
              type="submit"
              variant="primary"
              size="lg"
              disabled={loading || !listingId}
              className="w-full"
            >
              <SendIcon size={16} />
              <span>{loading ? 'Submitting Application...' : 'Submit Application'}</span>
            </GlassButton>
          </form>
        </GlassCard>
      )}
    </GlassPageContainer>
  );
}
