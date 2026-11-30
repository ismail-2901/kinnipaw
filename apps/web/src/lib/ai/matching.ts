import { normalizeText } from './language';
import type { AiSimilarityResult, SimilarityPostInput } from './types';

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'near', 'from', 'that', 'this', 'have', 'has', 'was', 'were',
  'are', 'very', 'lost', 'found', 'missing', 'animal', 'pet', 'please', 'help', 'call',
  'seen', 'last', 'around', 'area', 'dhaka', 'bangladesh', 'my', 'our', 'her', 'his', 'its',
]);

// Bilingual Bangla / Banglish / English color & distinctive feature normalization clusters
const COLOR_SYNONYMS: Record<string, string[]> = {
  black: ['black', 'kalo', 'কালো'],
  white: ['white', 'shada', 'sada', 'সাদা', 'snow'],
  brown: ['brown', 'badami', 'বাদামি', 'খয়েরি', 'chocolate', 'tan', 'beige'],
  golden: ['golden', 'gold', 'yellow', 'sonali', 'সোনালি', 'হলুদ', 'ginger', 'orange', 'কমলা'],
  gray: ['gray', 'grey', 'ash', 'silver', 'ধূসর', 'ছাই'],
  calico: ['calico', 'tricolor', 'tri-color', 'spotted', 'patched', 'চিতা', 'ডোরাকাটা', 'tabby'],
  red: ['red', 'lal', 'লাল'],
  blue: ['blue', 'nil', 'নীল'],
};

const FEATURE_SYNONYMS: Record<string, string[]> = {
  collar: ['collar', 'belt', 'বেল্ট', 'কলার', 'ribbon', 'ফিতা'],
  cat: ['cat', 'kitten', 'biral', 'বিড়াল', 'বিড়ালছানা'],
  dog: ['dog', 'puppy', 'kukur', 'কুকুর', 'কুকুরছানা'],
  small: ['small', 'tiny', 'young', 'choto', 'ছোট', 'বাচ্চা'],
  injured: ['injured', 'limping', 'wound', 'ahoto', 'আহত', 'খোঁড়া'],
};

function tokenize(text: string): Set<string> {
  const lowered = normalizeText(text).toLowerCase();
  const cleaned = lowered.replace(/[^\p{L}\p{N}\s-]/gu, ' ');
  const tokens = cleaned
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
  const set = new Set(tokens);
  // Inject normalized bilingual concept tokens so Bangla & English reports match cross-script
  for (const [concept, terms] of Object.entries(FEATURE_SYNONYMS)) {
    if (terms.some((term) => lowered.includes(term))) {
      set.add(`__feat_${concept}`);
    }
  }
  for (const [color, terms] of Object.entries(COLOR_SYNONYMS)) {
    if (terms.some((term) => lowered.includes(term))) {
      set.add(`__color_${color}`);
    }
  }
  return set;
}

function extractColorClusters(text: string): Set<string> {
  const lowered = normalizeText(text).toLowerCase();
  const found = new Set<string>();
  for (const [cluster, terms] of Object.entries(COLOR_SYNONYMS)) {
    if (terms.some((term) => lowered.includes(term))) {
      found.add(cluster);
    }
  }
  return found;
}

function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const item of a) {
    if (b.has(item)) intersection += 1;
  }
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

function computeDateProximityScore(dateA?: string | null, dateB?: string | null): number | null {
  if (!dateA || !dateB) return null;
  const tsA = Date.parse(dateA);
  const tsB = Date.parse(dateB);
  if (Number.isNaN(tsA) || Number.isNaN(tsB)) return null;
  const daysApart = Math.abs(tsA - tsB) / (1000 * 60 * 60 * 24);
  if (daysApart <= 3) return 1.0;
  if (daysApart <= 7) return 0.85;
  if (daysApart <= 14) return 0.65;
  if (daysApart <= 30) return 0.4;
  if (daysApart <= 60) return 0.2;
  return 0.05;
}

/**
 * Multi-factor Lost & Found similarity engine aligned with docs/ai/AI_SPEC.md.
 * Advisory only — always requires human confirmation.
 */
export function computeLostFoundSimilarity(
  source: SimilarityPostInput,
  candidate: SimilarityPostInput
): AiSimilarityResult {
  // Hard validity gates
  if (source.id === candidate.id) {
    return {
      score: 0,
      is_valid_pair: false,
      reasons: ['Cannot match a report against itself.'],
      breakdown: { species: 0, location: 0, description: 0, color: 0, date: 0 },
    };
  }

  if (
    source.report_type &&
    candidate.report_type &&
    source.report_type === candidate.report_type
  ) {
    return {
      score: 0,
      is_valid_pair: false,
      reasons: ['Both reports have the same report type (must compare Lost vs Found).'],
      breakdown: { species: 0, location: 0, description: 0, color: 0, date: 0 },
    };
  }

  if (
    source.species_id &&
    candidate.species_id &&
    source.species_id !== candidate.species_id
  ) {
    return {
      score: 0,
      is_valid_pair: false,
      reasons: ['Species mismatch between lost and found reports.'],
      breakdown: { species: 0, location: 0, description: 0, color: 0, date: 0 },
    };
  }

  const reasons: string[] = [];
  let weightedSum = 0;
  let totalWeight = 0;

  // 1. Species (25%)
  const speciesScore =
    source.species_id && candidate.species_id
      ? 1.0
      : source.species_name &&
          candidate.species_name &&
          source.species_name.toLowerCase() === candidate.species_name.toLowerCase()
        ? 1.0
        : 0.5;
  weightedSum += speciesScore * 0.25;
  totalWeight += 0.25;
  if (speciesScore >= 1.0) reasons.push('Same species confirmed');

  // 2. Coarse Area / Location overlap (25%)
  let locationScore = 0;
  if (source.last_seen_area_label && candidate.last_seen_area_label) {
    const locA = tokenize(source.last_seen_area_label);
    const locB = tokenize(candidate.last_seen_area_label);
    locationScore = jaccardSimilarity(locA, locB);
    weightedSum += locationScore * 0.25;
    totalWeight += 0.25;
    if (locationScore >= 0.4) {
      reasons.push(`Area overlap (${source.last_seen_area_label} ↔ ${candidate.last_seen_area_label})`);
    }
  }

  // 3. Description / Distinctive markings overlap (25%)
  const descA = tokenize(source.description);
  const descB = tokenize(candidate.description);
  const descScore = jaccardSimilarity(descA, descB);
  weightedSum += descScore * 0.25;
  totalWeight += 0.25;
  if (descScore >= 0.2) reasons.push('Shared distinctive description keywords');

  // 4. Bilingual color cluster overlap (15%)
  const colorsA = extractColorClusters(source.description);
  const colorsB = extractColorClusters(candidate.description);
  let colorScore = 0;
  if (colorsA.size > 0 && colorsB.size > 0) {
    colorScore = jaccardSimilarity(colorsA, colorsB);
    weightedSum += colorScore * 0.15;
    totalWeight += 0.15;
    if (colorScore > 0) reasons.push('Matching coat/color descriptors');
  }

  // 5. Date proximity (10%)
  const dateScore = computeDateProximityScore(source.incident_date, candidate.incident_date);
  if (dateScore !== null) {
    weightedSum += dateScore * 0.1;
    totalWeight += 0.1;
    if (dateScore >= 0.65) reasons.push('Reported within a close timeframe');
  }

  const normalizedScore = totalWeight > 0 ? weightedSum / totalWeight : 0;
  const boundedScore = Math.min(0.98, Math.max(0.05, Number(normalizedScore.toFixed(2))));

  if (reasons.length === 0) {
    reasons.push('Low lexical overlap; manual inspection recommended');
  }

  return {
    score: boundedScore,
    is_valid_pair: true,
    reasons,
    breakdown: {
      species: Number(speciesScore.toFixed(2)),
      location: Number(locationScore.toFixed(2)),
      description: Number(descScore.toFixed(2)),
      color: Number(colorScore.toFixed(2)),
      date: Number((dateScore ?? 0).toFixed(2)),
    },
  };
}
