'use client';

import React, { useEffect, useRef, useState } from 'react';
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
  PawIcon,
  SendIcon,
  ShieldCheckIcon,
  SparklesIcon,
} from '@/components/ui/icons';

interface SuggestedAction {
  label: string;
  href: string;
  tone: 'primary' | 'danger' | 'glass';
}

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  isEmergency?: boolean;
  emergencyBanner?: string;
  wildlifeNotice?: string;
  suggestedActions?: SuggestedAction[];
  disclaimer?: string;
}

const SPECIES_OPTIONS = [
  { value: 'dog', label: 'Dog (কুকুর)' },
  { value: 'cat', label: 'Cat (বিড়াল)' },
  { value: 'bird', label: 'Domestic Bird (পাখি)' },
  { value: 'rabbit', label: 'Rabbit (খরগোশ)' },
  { value: 'small_mammal', label: 'Small Mammal (হ্যামস্টার/গিনিপিগ)' },
  { value: 'fish', label: 'Ornamental Fish (মাছ)' },
  { value: 'reptile', label: 'Reptile (সরীসৃপ)' },
  { value: 'farm_animal', label: 'Farm Animal (ছাগল/গরু/মুরগি)' },
] as const;

const SUGGESTION_PILLS = [
  'Best daily nutrition guidelines',
  'Dhaka summer heatwave & load-shedding care',
  'বিড়ালের খাবার ও গ্রুমিং বিষয়ে জানতে চাই',
  'Indoor enrichment and exercise ideas',
  'Vaccine schedule awareness in Bangladesh',
  'Amar kukurer potty training kivabe korbo?',
] as const;

export default function AnimalCareAssistantPage() {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        'Hello! I am your KINNIPAW Educational Animal Care Companion (English, বাংলা & Banglish supported). Ask me about species-specific diet, grooming, humane training, vaccine awareness, Bangladesh heatwave/monsoon care, or responsible adoption. Note: I never diagnose medical conditions or prescribe medications.',
      disclaimer: 'Educational guidance only; never replaces licensed veterinary care.',
    },
  ]);
  const [input, setInput] = useState('');
  const [species, setSpecies] = useState('dog');
  const [loading, setLoading] = useState(false);
  const [requestError, setRequestError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages, loading]);

  const handleSend = async (queryText?: string) => {
    const text = (queryText ?? input).trim();
    if (text.length < 3 || loading) return;

    const userMsg: Message = { id: `u-${Date.now()}`, role: 'user', content: text };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setRequestError(null);
    setLoading(true);

    try {
      const res = await fetch('/api/v1/ai/care-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: text, species }),
      });

      const json = await res.json().catch(() => null);

      if (!res.ok) {
        const message =
          res.status === 429
            ? 'Rate limit reached — please wait a few seconds before sending another care question.'
            : json?.error?.message || 'Unable to process your question right now.';
        setRequestError(message);
        return;
      }

      const data = json.data;
      const assistantMsg: Message = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: data.answer,
        isEmergency: data.is_emergency,
        emergencyBanner: data.emergency_banner,
        wildlifeNotice: data.wildlife_notice,
        suggestedActions: data.suggested_actions,
        disclaimer: data.disclaimer,
      };

      setMessages((prev) => [...prev, assistantMsg]);
    } catch {
      setRequestError(
        'Network connection interrupted. Please check your connection or consult an accredited veterinarian directly.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <GlassPageContainer size="medium" className="space-y-6">
      <GlassHero
        eyebrow={
          <GlassBadge tone="dark" icon={<SparklesIcon size={13} />}>
            Bilingual Educational Care Companion • EN / বাংলা
          </GlassBadge>
        }
        title="KINNIPAW Animal Care Companion"
        description="Species-specific nutrition, humane training, grooming, Bangladesh heat/monsoon safety, and Wildlife Act 2026 guidance."
        actions={
          <GlassLinkButton href="/feed" variant="glass" size="sm">
            <ArrowLeftIcon size={15} />
            <span>Return to Feed</span>
          </GlassLinkButton>
        }
      />

      {/* Guardrail Disclaimer Banner (AGENTS.md §17) */}
      <GlassAlert
        tone="warning"
        icon={<ShieldCheckIcon size={18} className="text-[#B86548]" />}
        title="Non-Diagnostic Guarantee • Emergency Veterinary Care Warning"
      >
        <strong>Non-Diagnostic Guarantee:</strong> KINNIPAW AI provides educational wellness tips
        only. It never provides medical diagnoses or drug prescriptions. For emergencies, contact a
        licensed vet immediately.
      </GlassAlert>

      {/* Telegram-style Liquid Glass Chat Window */}
      <GlassCard variant="strong" padding="none" className="overflow-hidden flex flex-col">
        {/* Chat Window Header & Species Selector */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[#245B45]/10 bg-white/55 px-4 sm:px-6 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#2D6F55] to-[#173D2E] text-white shadow-sm">
              <SparklesIcon size={18} />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-bold text-[#17211D] truncate">KINNIPAW Care Guide</p>
              <p className="text-[11px] font-medium text-[#4E5D55] flex items-center gap-1.5">
                <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500" aria-hidden="true" />
                <span>8 Species • English, বাংলা &amp; Banglish</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 rounded-full bg-white/80 border border-white/90 px-3 py-1.5 shadow-sm max-w-full">
            <PawIcon size={14} className="text-[#245B45] shrink-0" />
            <label htmlFor="companionSpecies" className="text-[11px] font-bold text-[#36453E] shrink-0">
              Species:
            </label>
            <select
              id="companionSpecies"
              value={species}
              onChange={(e) => setSpecies(e.target.value)}
              className="bg-transparent text-xs font-bold text-[#1B4736] outline-none cursor-pointer pr-1 min-w-0 max-w-[165px]"
            >
              {SPECIES_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Messages Scroll Area */}
        <div className="flex-1 overflow-y-auto space-y-4 p-4 sm:p-6 min-h-[340px] max-h-[540px] bg-gradient-to-b from-white/30 to-[#E5F0EA]/25">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              {m.emergencyBanner && (
                <GlassAlert
                  tone="danger"
                  icon={<AlertTriangleIcon size={18} className="text-red-700" />}
                  className="mb-2.5 max-w-xl font-semibold"
                >
                  {m.emergencyBanner}
                </GlassAlert>
              )}

              <div
                className={`max-w-[90%] sm:max-w-xl px-4 sm:px-5 py-3.5 text-sm leading-relaxed whitespace-pre-line break-words ${
                  m.role === 'user' ? 'liquid-bubble-out' : 'liquid-bubble-in'
                }`}
              >
                {m.content}
              </div>

              {m.suggestedActions && m.suggestedActions.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-2 max-w-xl">
                  {m.suggestedActions.map((act) => (
                    <GlassLinkButton key={act.href + act.label} href={act.href} variant={act.tone} size="sm">
                      {act.label}
                    </GlassLinkButton>
                  ))}
                </div>
              )}

              {m.disclaimer && (
                <span className="mt-1.5 px-1 text-[10px] text-[#4E5D55]/85 italic max-w-xl">
                  {m.disclaimer}
                </span>
              )}
            </div>
          ))}

          {loading && (
            <div className="flex items-start">
              <div className="liquid-bubble-in px-4 py-3 flex items-center gap-2.5 text-xs font-medium text-[#4E5D55]">
                <span className="flex gap-1" aria-hidden="true">
                  <span className="h-2 w-2 rounded-full bg-[#245B45] animate-pulse" />
                  <span className="h-2 w-2 rounded-full bg-[#66856C] animate-pulse" />
                  <span className="h-2 w-2 rounded-full bg-[#D98769] animate-pulse" />
                </span>
                <span>Consulting animal wellness knowledge base...</span>
              </div>
            </div>
          )}

          {requestError && (
            <GlassAlert tone="danger" icon={<AlertTriangleIcon size={16} className="text-red-700" />}>
              {requestError}
            </GlassAlert>
          )}
          <div ref={endRef} />
        </div>

        {/* Suggestion Quick Pills + Floating Composer */}
        <div className="border-t border-[#245B45]/10 bg-white/65 p-3.5 sm:p-5 space-y-3">
          <div className="flex flex-wrap gap-1.5 sm:gap-2">
            {SUGGESTION_PILLS.map((pill) => (
              <button
                key={pill}
                type="button"
                disabled={loading}
                onClick={() => handleSend(pill)}
                className="liquid-pill text-[11px] cursor-pointer disabled:opacity-50"
              >
                {pill}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSend();
            }}
            className="flex items-center gap-2 rounded-full bg-white/85 border border-[#245B45]/15 p-1.5 pl-3.5 sm:pl-4 shadow-sm focus-within:border-[#245B45] focus-within:ring-4 focus-within:ring-[#245B45]/12 transition"
          >
            <input
              type="text"
              aria-label="Ask an animal care question"
              placeholder="Ask in English, বাংলা, or Banglish..."
              minLength={3}
              maxLength={1000}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={loading}
              className="flex-1 min-w-0 bg-transparent py-2 text-sm text-[#17211D] placeholder:text-[#6B7C73] outline-none"
            />
            <GlassButton
              type="submit"
              variant="primary"
              size="md"
              disabled={loading || input.trim().length < 3}
              className="shrink-0 px-4 sm:px-5"
            >
              <SendIcon size={15} />
              <span className="hidden xs:inline sm:inline">Ask</span>
            </GlassButton>
          </form>
        </div>
      </GlassCard>
    </GlassPageContainer>
  );
}
