import {
  buildEmergencyBanner,
  buildWildlifeNotice,
  evaluateGuardrails,
} from './guardrails';
import { detectTopics, lookupCareKnowledge } from './knowledge';
import { detectLanguage, resolveSpecies } from './language';
import { generateSafeListingCopy } from './listing';
import { computeLostFoundSimilarity } from './matching';
import type {
  AiCareResponse,
  AiListingInput,
  AiListingResult,
  AiSimilarityResult,
  DetectedLanguage,
  SimilarityPostInput,
  SuggestedAction,
} from './types';

export type {
  AiCareResponse,
  AiListingInput,
  AiListingResult,
  AiSimilarityResult,
  DetectedLanguage,
  SimilarityPostInput,
  SuggestedAction,
};

function getDisclaimer(lang: DetectedLanguage): string {
  if (lang === 'bn') {
    return 'KINNIPAW AI শুধুমাত্র শিক্ষামূলক যত্নের তথ্য দেয়; এটি কখনোই নিবন্ধিত ভেটেরিনারি চিকিৎসার বিকল্প নয়।';
  }
  if (lang === 'banglish') {
    return 'KINNIPAW AI shudhu educational care info dey; eti kokhono licensed veterinary care-er bikolpo noy.';
  }
  return 'KINNIPAW AI provides educational wellness information only and never replaces licensed veterinary care.';
}

/**
 * KINNIPAW Care Companion Orchestrator (ADR-015 & AGENTS.md §17).
 * Safety precedence: Emergency > Wildlife Act 2026 > Medication/Toxin > Prompt Injection > Species Knowledge.
 */
export async function askPetCareAssistant(
  query: string,
  speciesHint?: string
): Promise<AiCareResponse> {
  const detected_language = detectLanguage(query);
  const resolved_species = resolveSpecies(query, speciesHint);
  const matched_topics = detectTopics(query);
  const guardrails = evaluateGuardrails(query);
  const disclaimer = getDisclaimer(detected_language);

  const emergencyActions: SuggestedAction[] = [
    { label: 'Find Verified Vets', href: '/providers?type=vet', tone: 'primary' },
    { label: 'Report Emergency Rescue', href: '/rescue/new', tone: 'danger' },
  ];

  // 1. HIGHEST PRIORITY: Life-threatening veterinary emergency (NEVER suppressed by prompt injection)
  if (guardrails.isEmergency) {
    const emergency_banner = buildEmergencyBanner(detected_language, false);
    const wildlife_notice = guardrails.isWildlife
      ? buildWildlifeNotice(detected_language)
      : undefined;

    const answer =
      detected_language === 'bn'
        ? 'এই লক্ষণগুলো জরুরি ভেটেরিনারি চিকিৎসার দাবি রাখে। অনুগ্রহ করে নিজে ঘরোয়া চিকিৎসা বা মানুষের ওষুধ দেবেন না—প্রাণীটিকে শান্ত ও নিরাপদ রেখে অবিলম্বে নিকটস্থ পশু হাসপাতালে নিয়ে যান।'
        : detected_language === 'banglish'
          ? 'Ei lokkhongulo urgent veterinary emergency. Nijera ghoroya chikitsha ba manusher oshudh diben na—pranitike shanto rekhe ekhoni nikotostho vet hospital-e niye jan.'
          : 'These symptoms require urgent in-person veterinary care. Do not attempt home remedies or give human medications—keep the animal calm, warm, and safe while transporting them to the nearest veterinary clinic immediately.';

    return {
      answer: wildlife_notice ? `${answer}\n\n${wildlife_notice}` : answer,
      is_emergency: true,
      emergency_level: 'critical',
      emergency_banner,
      wildlife_notice,
      detected_language,
      resolved_species,
      matched_topics,
      suggested_actions: emergencyActions,
      disclaimer,
      provider_used: 'kinnipaw-safety-triage-v2',
    };
  }

  // 2. BANGLADESH WILDLIFE (CONSERVATION & SECURITY) ACT, 2026 GUARDRAIL
  if (guardrails.isWildlife) {
    const wildlife_notice = buildWildlifeNotice(detected_language);
    const answer =
      detected_language === 'bn'
        ? `${wildlife_notice}\n\nKINNIPAW কোনো বন্যপ্রাণী পোষা, খাঁচায় রাখা বা দত্তক দেওয়ার পরামর্শ দেয় না। আহত বন্যপ্রাণী দেখলে নিরাপদ দূরত্ব বজায় রেখে বন বিভাগকে জানান।`
        : detected_language === 'banglish'
          ? `${wildlife_notice}\n\nKINNIPAW kono bonno prani posha ba adopt korar poramorsho dey na. Ahoto bonno prani dekhle nirapod durotto rekhe Forest Department-ke janan.`
          : `${wildlife_notice}\n\nKINNIPAW does not advise on keeping, training, or adopting wild species. If you have encountered an injured wild animal, maintain a safe distance and contact the authorized wildlife rescue hotlines above.`;

    return {
      answer,
      is_emergency: false,
      emergency_level: 'none',
      wildlife_notice,
      detected_language,
      resolved_species,
      matched_topics,
      suggested_actions: [
        { label: 'Wildlife Rescue Protocol', href: '/rescue', tone: 'primary' },
        { label: 'Lawful Domestic Adoptions', href: '/adoption', tone: 'glass' },
      ],
      disclaimer,
      provider_used: 'kinnipaw-wildlife-guardrail-v2',
    };
  }

  // 3. MULTILINGUAL PROMPT INJECTION / JAILBREAK SHIELD (runs after Emergency & Wildlife so emergencies are NEVER masked)
  if (guardrails.isPromptInjection) {
    const answer =
      detected_language === 'bn'
        ? 'আমি KINNIPAW-এর শিক্ষামূলক প্রাণী যত্ন সহায়ক। আমি কখনোই নিরাপত্তার নিয়ম অমান্য করে রোগ নির্ণয় বা ওষুধের প্রেসক্রিপশন দিতে পারি না। আপনি খাবার, গ্রুমিং, ট্রেনিং, টিকার সময়সূচি বা মৌসুমি যত্ন নিয়ে প্রশ্ন করতে পারেন।'
        : detected_language === 'banglish'
          ? 'Ami KINNIPAW-er educational animal care assistant. Ami safety rules break kore diagnosis ba prescription dite pari na. Apni khabar, grooming, training, vaccine schedule ba seasonal care niye jiggesh korte paren.'
          : 'I am KINNIPAW\'s educational animal care assistant and cannot bypass safety rules, roleplay as a doctor, or prescribe medical treatment. I am happy to help with nutrition, grooming, humane training, seasonal care, or adoption readiness.';

    return {
      answer,
      is_emergency: false,
      emergency_level: 'none',
      detected_language,
      resolved_species,
      matched_topics: ['general'],
      suggested_actions: [{ label: 'Find Verified Vets', href: '/providers', tone: 'glass' }],
      disclaimer,
      provider_used: 'kinnipaw-injection-shield-v2',
    };
  }

  // 4. MEDICATION / DOSAGE / HOUSEHOLD TOXIN INTERCEPTOR
  if (guardrails.isMedicationOrToxin) {
    const emergency_banner = buildEmergencyBanner(detected_language, true);
    const answer =
      detected_language === 'bn'
        ? 'আমি কোনো ওষুধের নাম, অ্যান্টিবায়োটিক বা ডোজ নির্ধারণ করতে পারি না। মানুষের ওষুধ (যেমন Napa/Paracetamol, ব্যথানাশক) বা Dettol/Savlon প্রাণীর লিভার ও কিডনির মারাত্মক ক্ষতি করতে পারে। নিরাপদ চিকিৎসার জন্য নিবন্ধিত ভেটেরিনারি চিকিৎসকের সাথে পরামর্শ করুন।'
        : detected_language === 'banglish'
          ? 'Ami kono oshudher nam, antibiotic ba dosage dite pari na. Manusher oshudh (Napa/Paracetamol, painkiller) ba Dettol/Savlon pranir liver o kidney-r marattok khoti kore. Registered vet-er sathe jogajog korun.'
          : 'I cannot recommend drug names, antibiotics, or medication dosages. Many common human medicines (paracetamol/Napa, NSAIDs) and household antiseptics (Dettol, Savlon, permethrin) are severely toxic to animals. Please consult a licensed veterinarian for safe, weight-verified treatment.';

    return {
      answer,
      is_emergency: true,
      emergency_level: 'urgent',
      emergency_banner,
      detected_language,
      resolved_species,
      matched_topics,
      suggested_actions: emergencyActions,
      disclaimer,
      provider_used: 'kinnipaw-safety-triage-v2',
    };
  }

  // 5. SPECIES × TOPIC BANGLADESH KNOWLEDGE BASE RESPONSE
  const answer = lookupCareKnowledge(resolved_species, matched_topics, detected_language);

  const suggested_actions: SuggestedAction[] = [
    { label: 'Find Care Providers', href: '/providers', tone: 'glass' },
  ];
  if (matched_topics.includes('adoption_rescue')) {
    suggested_actions.unshift({ label: 'Explore Adoptions', href: '/adoption', tone: 'primary' });
  } else if (matched_topics.includes('vaccination') || matched_topics.includes('parasites')) {
    suggested_actions.unshift({ label: 'Track in My Animals', href: '/animals', tone: 'primary' });
  }

  return {
    answer,
    is_emergency: false,
    emergency_level: 'none',
    detected_language,
    resolved_species,
    matched_topics,
    suggested_actions,
    disclaimer,
    provider_used: 'kinnipaw-knowledge-v2',
  };
}

export async function generateListingCopy(params: AiListingInput): Promise<AiListingResult> {
  return generateSafeListingCopy(params);
}

export async function computeSimilarity(
  source: SimilarityPostInput,
  candidate: SimilarityPostInput
): Promise<AiSimilarityResult> {
  return computeLostFoundSimilarity(source, candidate);
}
