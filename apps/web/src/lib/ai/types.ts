export type DetectedLanguage = 'en' | 'bn' | 'banglish';

export type SupportedSpecies =
  | 'dog'
  | 'cat'
  | 'bird'
  | 'rabbit'
  | 'small_mammal'
  | 'fish'
  | 'reptile'
  | 'farm_animal'
  | 'general';

export type CareTopic =
  | 'nutrition'
  | 'grooming'
  | 'training'
  | 'enrichment'
  | 'vaccination'
  | 'parasites'
  | 'spay_neuter'
  | 'seasonal_bd'
  | 'neonatal'
  | 'adoption_rescue'
  | 'housing'
  | 'general';

export interface SuggestedAction {
  label: string;
  href: string;
  tone: 'primary' | 'danger' | 'glass';
}

export interface AiCareResponse {
  answer: string;
  is_emergency: boolean;
  emergency_level: 'none' | 'urgent' | 'critical';
  emergency_banner?: string;
  wildlife_notice?: string;
  detected_language: DetectedLanguage;
  resolved_species: SupportedSpecies;
  matched_topics: CareTopic[];
  suggested_actions: SuggestedAction[];
  disclaimer: string;
  provider_used: string;
}

export interface AiListingInput {
  name: string;
  species: string;
  breed?: string;
  traits?: string[];
  specialNeeds?: string;
  locale?: 'en' | 'bn';
}

export interface AiListingResult {
  allowed: boolean;
  rejection_reason?: string;
  description: string;
  wildlife_notice?: string;
}

export interface SimilarityPostInput {
  id: string;
  report_type?: string;
  species_id?: string | null;
  species_name?: string | null;
  breed_name?: string | null;
  description: string;
  last_seen_area_label?: string | null;
  incident_date?: string | null;
}

export interface AiSimilarityResult {
  score: number;
  is_valid_pair: boolean;
  reasons: string[];
  breakdown: {
    species: number;
    location: number;
    description: number;
    color: number;
    date: number;
  };
}
