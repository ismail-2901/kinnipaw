'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  GlassAlert,
  GlassButton,
  GlassCard,
  GlassLinkButton,
} from '@/components/ui/liquid';
import {
  AlertTriangleIcon,
  CalendarIcon,
  CheckCircleIcon,
  LogInIcon,
  PlusIcon,
  SendIcon,
  StarIcon,
} from '@/components/ui/icons';

interface UserAnimalOption {
  id: string;
  name: string;
  speciesName?: string | null;
}

interface ProviderActionsProps {
  providerId: string;
  providerName: string;
  isAuthenticated: boolean;
  animals: UserAnimalOption[];
}

interface ApiEnvelope {
  data?: unknown;
  error?: { code?: string; message?: string };
}

function getDefaultAppointmentLocal(): string {
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(tomorrow);
  return `${parts}T10:00`;
}

export function ProviderActions({
  providerId,
  providerName,
  isAuthenticated,
  animals,
}: ProviderActionsProps) {
  const router = useRouter();

  // Appointment booking state
  const [bookingOpen, setBookingOpen] = useState(false);
  const [animalId, setAnimalId] = useState(animals[0]?.id ?? '');
  const [requestedAt, setRequestedAt] = useState('');
  const [visitNotes, setVisitNotes] = useState('');
  const [bookingLoading, setBookingLoading] = useState(false);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [bookingSuccess, setBookingSuccess] = useState<string | null>(null);

  // Review composer state
  const [rating, setRating] = useState<number>(5);
  const [reviewBody, setReviewBody] = useState('');
  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [reviewSuccess, setReviewSuccess] = useState<string | null>(null);

  useEffect(() => {
    setRequestedAt(getDefaultAppointmentLocal());
  }, []);

  const handleBookAppointment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!animalId) {
      setBookingError('Please select an animal profile for this appointment.');
      return;
    }
    if (!requestedAt) {
      setBookingError('Please choose a preferred date and time.');
      return;
    }

    setBookingLoading(true);
    setBookingError(null);
    setBookingSuccess(null);

    try {
      const parsedDate = new Date(requestedAt);
      const isoDate = Number.isNaN(parsedDate.getTime())
        ? requestedAt
        : parsedDate.toISOString();

      const res = await fetch('/api/v1/appointments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider_profile_id: providerId,
          animal_id: animalId,
          requested_at: isoDate,
          notes: visitNotes.trim() || undefined,
        }),
      });

      let json: ApiEnvelope | null = null;
      try {
        json = (await res.json()) as ApiEnvelope;
      } catch {
        json = null;
      }

      if (res.status === 401) {
        setBookingError('Please sign in to schedule an appointment.');
        return;
      }

      if (!res.ok) {
        throw new Error(json?.error?.message || 'Unable to submit appointment request.');
      }

      setVisitNotes('');
      setBookingSuccess(
        `Appointment request sent to ${providerName}. Status is pending provider confirmation.`
      );
      setBookingOpen(false);
    } catch (err: unknown) {
      setBookingError(err instanceof Error ? err.message : 'Appointment request failed.');
    } finally {
      setBookingLoading(false);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setReviewLoading(true);
    setReviewError(null);
    setReviewSuccess(null);

    try {
      const res = await fetch(`/api/v1/providers/${encodeURIComponent(providerId)}/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rating,
          body: reviewBody.trim() || undefined,
        }),
      });

      let json: ApiEnvelope | null = null;
      try {
        json = (await res.json()) as ApiEnvelope;
      } catch {
        json = null;
      }

      if (res.status === 401) {
        setReviewError('Please sign in to publish a review.');
        return;
      }

      if (!res.ok) {
        const rawMsg = json?.error?.message || '';
        if (rawMsg.toLowerCase().includes('unique') || rawMsg.toLowerCase().includes('duplicate')) {
          throw new Error('You have already submitted a review for this provider.');
        }
        throw new Error(rawMsg || 'Unable to submit review right now.');
      }

      setReviewBody('');
      setReviewSuccess('Thank you! Your review has been published.');
      router.refresh();
    } catch (err: unknown) {
      setReviewError(err instanceof Error ? err.message : 'Review submission failed.');
    } finally {
      setReviewLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Schedule Visit Card */}
      <GlassCard variant="strong" padding="md" className="space-y-4">
        <div>
          <h2 className="text-base font-bold text-[#17211D]">Request an Appointment</h2>
          <p className="mt-1 text-xs leading-relaxed text-[#4E5D55]">
            Book a consultation or care visit for your animal with {providerName}.
          </p>
        </div>

        {bookingSuccess && (
          <GlassAlert tone="success" icon={<CheckCircleIcon size={16} />}>
            {bookingSuccess}
          </GlassAlert>
        )}

        {!isAuthenticated ? (
          <GlassLinkButton href="/sign-in" variant="primary" size="lg" className="w-full">
            <LogInIcon size={16} />
            <span>Sign In to Schedule Visit</span>
          </GlassLinkButton>
        ) : (
          <>
            <GlassButton
              type="button"
              variant={bookingOpen ? 'glass' : 'primary'}
              size="lg"
              className="w-full"
              aria-expanded={bookingOpen}
              onClick={() => {
                setBookingOpen((prev) => !prev);
                setBookingError(null);
              }}
            >
              <CalendarIcon size={16} />
              <span>{bookingOpen ? 'Close Booking Form' : 'Schedule Visit'}</span>
            </GlassButton>

            {bookingOpen && (
              <div className="border-t border-[#245B45]/10 pt-4">
                {animals.length === 0 ? (
                  <div className="rounded-2xl liquid-glass-subtle p-4 text-center space-y-3">
                    <p className="text-xs text-[#4E5D55]">
                      Register an animal profile first so the care provider knows which animal needs
                      attention.
                    </p>
                    <GlassLinkButton href="/animals/new" variant="primary" size="sm" className="w-full">
                      <PlusIcon size={14} />
                      <span>Add Animal Profile</span>
                    </GlassLinkButton>
                  </div>
                ) : (
                  <form onSubmit={handleBookAppointment} className="space-y-4">
                    {bookingError && (
                      <GlassAlert tone="danger" icon={<AlertTriangleIcon size={15} />}>
                        {bookingError}
                      </GlassAlert>
                    )}

                    <div>
                      <label
                        htmlFor="booking-animal"
                        className="block text-[11px] font-bold uppercase tracking-wider text-[#36453E] mb-1.5"
                      >
                        Select Animal
                      </label>
                      <select
                        id="booking-animal"
                        value={animalId}
                        onChange={(e) => setAnimalId(e.target.value)}
                        required
                        className="liquid-input text-xs"
                      >
                        {animals.map((animal) => (
                          <option key={animal.id} value={animal.id}>
                            {animal.name}
                            {animal.speciesName ? ` (${animal.speciesName})` : ''}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="booking-datetime"
                        className="block text-[11px] font-bold uppercase tracking-wider text-[#36453E] mb-1.5"
                      >
                        Preferred Date &amp; Time
                      </label>
                      <input
                        id="booking-datetime"
                        type="datetime-local"
                        value={requestedAt}
                        onChange={(e) => setRequestedAt(e.target.value)}
                        required
                        className="liquid-input text-xs"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="booking-notes"
                        className="block text-[11px] font-bold uppercase tracking-wider text-[#36453E] mb-1.5"
                      >
                        Reason for Visit (Optional)
                      </label>
                      <textarea
                        id="booking-notes"
                        rows={3}
                        maxLength={1000}
                        placeholder="e.g. Annual vaccination, wellness checkup, grooming..."
                        value={visitNotes}
                        onChange={(e) => setVisitNotes(e.target.value)}
                        className="liquid-input text-xs"
                      />
                    </div>

                    <GlassButton
                      type="submit"
                      variant="primary"
                      size="md"
                      disabled={bookingLoading}
                      className="w-full"
                    >
                      <SendIcon size={15} />
                      <span>
                        {bookingLoading ? 'Submitting Request...' : 'Confirm Appointment Request'}
                      </span>
                    </GlassButton>
                  </form>
                )}
              </div>
            )}
          </>
        )}
      </GlassCard>

      {/* Review Composer Card */}
      <GlassCard variant="default" padding="md" className="space-y-4">
        <div className="flex items-center gap-2">
          <StarIcon size={17} className="text-amber-500 shrink-0" />
          <h2 className="text-base font-bold text-[#17211D]">Leave a Review</h2>
        </div>

        {reviewSuccess && (
          <GlassAlert tone="success" icon={<CheckCircleIcon size={15} />}>
            {reviewSuccess}
          </GlassAlert>
        )}

        {!isAuthenticated ? (
          <div className="space-y-3">
            <p className="text-xs leading-relaxed text-[#4E5D55]">
              Sign in to share your experience with {providerName} and help other guardians choose
              ethical care.
            </p>
            <GlassLinkButton href="/sign-in" variant="glass" size="sm" className="w-full">
              <LogInIcon size={14} />
              <span>Sign In to Write Review</span>
            </GlassLinkButton>
          </div>
        ) : (
          <form onSubmit={handleReviewSubmit} className="space-y-4">
            {reviewError && (
              <GlassAlert tone="danger" icon={<AlertTriangleIcon size={15} />}>
                {reviewError}
              </GlassAlert>
            )}

            <fieldset>
              <legend className="block text-[11px] font-bold uppercase tracking-wider text-[#36453E] mb-2">
                Rating ({rating} / 5)
              </legend>
              <div className="flex flex-wrap items-center gap-1.5" role="radiogroup" aria-label="Star rating">
                {[1, 2, 3, 4, 5].map((star) => {
                  const selected = star <= rating;
                  return (
                    <button
                      key={star}
                      type="button"
                      role="radio"
                      aria-checked={rating === star}
                      aria-label={`${star} ${star === 1 ? 'star' : 'stars'}`}
                      onClick={() => setRating(star)}
                      className={`inline-flex items-center justify-center rounded-xl border px-2.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                        selected
                          ? 'border-amber-400/50 bg-amber-400/15 text-amber-800'
                          : 'border-[#245B45]/12 bg-white/60 text-[#4E5D55] hover:bg-white/90'
                      }`}
                    >
                      <StarIcon
                        size={15}
                        className={selected ? 'text-amber-500' : 'text-[#66856C]/50'}
                      />
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <div>
              <label
                htmlFor="provider-review-body"
                className="block text-[11px] font-bold uppercase tracking-wider text-[#36453E] mb-1.5"
              >
                Your Experience (Optional)
              </label>
              <textarea
                id="provider-review-body"
                rows={3}
                maxLength={1000}
                placeholder="Share care quality, gentle handling, clarity of advice, and clinic hygiene..."
                value={reviewBody}
                onChange={(e) => setReviewBody(e.target.value)}
                className="liquid-input text-xs"
              />
            </div>

            <GlassButton
              type="submit"
              variant="glass"
              size="md"
              disabled={reviewLoading}
              className="w-full"
            >
              <SendIcon size={14} />
              <span>{reviewLoading ? 'Publishing Review...' : 'Publish Review'}</span>
            </GlassButton>
          </form>
        )}
      </GlassCard>
    </div>
  );
}
