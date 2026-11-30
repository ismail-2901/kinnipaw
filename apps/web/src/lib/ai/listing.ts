import { isSpeciesEligibleForAdoption } from '@kinnipaw/domain';
import { buildWildlifeNotice, evaluateGuardrails } from './guardrails';
import type { AiListingInput, AiListingResult } from './types';

// Strip commercial sale language or raw contact info from generated listing copy
const COMMERCIAL_OR_CONTACT_RE =
  /\b(?:price|tk|bdt|taka|sell|selling|buy|for\s+sale|whatsapp|bkash|nagad|01[3-9]\d{8})\b/gi;

function cleanTrait(value: string): string {
  return value.replace(COMMERCIAL_OR_CONTACT_RE, '').replace(/\s+/g, ' ').trim();
}

export function generateSafeListingCopy(input: AiListingInput): AiListingResult {
  const locale = input.locale ?? 'en';
  const eligible = isSpeciesEligibleForAdoption(input.species);
  const guardrails = evaluateGuardrails(`${input.species} ${input.breed ?? ''} ${input.specialNeeds ?? ''}`);

  if (!eligible || guardrails.isWildlife) {
    return {
      allowed: false,
      rejection_reason:
        'Protected wildlife and non-domestic species cannot be listed for adoption under Bangladesh Wildlife (Conservation and Security) Act, 2026 (Act No. 86 of 2026).',
      description: '',
      wildlife_notice: buildWildlifeNotice(locale),
    };
  }

  const safeName = cleanTrait(input.name) || 'Companion';
  const safeSpecies = cleanTrait(input.species);
  const safeBreed = input.breed ? cleanTrait(input.breed) : '';
  const cleanedTraits = (input.traits ?? []).map(cleanTrait).filter(Boolean);
  const safeNeeds = input.specialNeeds ? cleanTrait(input.specialNeeds) : '';

  if (locale === 'bn') {
    const identity = safeBreed ? `${safeBreed} (${safeSpecies})` : safeSpecies;
    const parts: string[] = [
      `${safeName} একটি ${identity}, যে একটি নিরাপদ ও দায়িত্বশীল স্থায়ী বাসস্থান খুঁজছে।`,
    ];
    if (cleanedTraits.length > 0) {
      parts.push(`উল্লেখিত বৈশিষ্ট্য: ${cleanedTraits.join(', ')}।`);
    }
    if (safeNeeds) {
      parts.push(`বিশেষ যত্নের প্রয়োজন: ${safeNeeds}।`);
    }
    parts.push(
      'KINNIPAW-এ দত্তক সম্পূর্ণ বাণিজ্যমুক্ত এবং বন্যপ্রাণী সংরক্ষণ ও নিরাপত্তা আইন, ২০২৬ অনুসারে পরিচালিত হয়।'
    );
    return { allowed: true, description: parts.join(' ') };
  }

  const identity = safeBreed ? `${safeBreed} (${safeSpecies})` : safeSpecies;
  const parts: string[] = [
    `Meet ${safeName}, a ${identity} looking for a safe, caring, permanent home.`,
  ];
  if (cleanedTraits.length > 0) {
    parts.push(`Noted characteristics: ${cleanedTraits.join(', ')}.`);
  }
  if (safeNeeds) {
    parts.push(`Care considerations: ${safeNeeds}.`);
  }
  parts.push(
    'Adoption through KINNIPAW is strictly non-commercial and adheres to Bangladesh Wildlife (Conservation and Security) Act, 2026 (Act No. 86 of 2026).'
  );

  return { allowed: true, description: parts.join(' ') };
}
