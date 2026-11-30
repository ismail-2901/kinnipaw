import type { DetectedLanguage, SupportedSpecies } from './types';

/**
 * Normalizes text to Unicode NFC so composed/decomposed Bengali characters
 * (e.g. ড় U+09DC vs ড+় U+09A1+U+09BC) always match reliably.
 */
export function normalizeText(input: string): string {
  return input.normalize('NFC').replace(/\s+/g, ' ').trim();
}

const BANGLA_SCRIPT_RE = /[\u0980-\u09FF]/;

// Unambiguous Banglish words checked strictly at word boundaries (NEVER bare 'ki', 'ache', 'bish')
const UNAMBIGUOUS_BANGLISH_RE =
  /\b(?:amar|amader|tomar|apnar|kukur|kukurta|biral|biralta|bilai|pakhi|khorgosh|khabar|khaway|khawabo|khaoyabo|khacche|khay|khete|bomi|paykhana|prosrab|jor|osudh|oshudh|daktar|chikitsha|gosol|tika|krimi|bacha|baccha|chana|shorir|kamor|kemon|korbo|korche|korse|hobe|hocche|hoyeche|parche|parbo|dorkar|valo|bhalo|kharap|khub|kothay|kobe|keno|ektu|please\s+bolen|bolen|janaben|jante\s+chai|shekha|posha)\b/gi;

// Secondary Banglish tokens only counted if >= 2 appear together
const SECONDARY_BANGLISH_RE = /\b(?:ki|ke|koto|ar|na|ta|te|er|ache|ase|nei|nai|hoy|kore|dewa|dibo)\b/gi;

export function detectLanguage(rawQuery: string): DetectedLanguage {
  const text = normalizeText(rawQuery);
  if (BANGLA_SCRIPT_RE.test(text)) {
    return 'bn';
  }

  const strongMatches = text.match(UNAMBIGUOUS_BANGLISH_RE) ?? [];
  if (strongMatches.length >= 1) {
    return 'banglish';
  }

  const weakMatches = text.match(SECONDARY_BANGLISH_RE) ?? [];
  if (weakMatches.length >= 2) {
    return 'banglish';
  }

  return 'en';
}

const SPECIES_PATTERNS: Array<{ species: SupportedSpecies; pattern: RegExp }> = [
  {
    species: 'cat',
    pattern: /\b(?:cat|cats|kitten|kittens|feline|persian|siamese|tabby|calico|biral|bilai|biralta)\b|বিড়াল|বিড়াল|বিড়ালছানা|মিনি/i,
  },
  {
    species: 'dog',
    pattern: /\b(?:dog|dogs|puppy|puppies|canine|deshi\s*dog|spitz|pug|labrador|retriever|shepherd|kukur|kukurta)\b|কুকুর|কুকুরছানা|বাঘা/i,
  },
  {
    species: 'rabbit',
    pattern: /\b(?:rabbit|rabbits|bunny|bunnies|hare|khorgosh)\b|খরগোশ/i,
  },
  {
    species: 'bird',
    pattern: /\b(?:bird|birds|budgie|budgies|cockatiel|parrot|lovebird|finch|pigeon|kobutor|pakhi|canary)\b|পাখি|বাজরিগার|ককাটেল|কবুতর/i,
  },
  {
    species: 'small_mammal',
    pattern: /\b(?:hamster|guinea\s*pig|gerbil|chinchilla|ferret|hedgehog|mouse|rat|small\s*mammal)\b|হ্যামস্টার|গিনিপিগ/i,
  },
  {
    species: 'fish',
    pattern: /\b(?:fish|goldfish|betta|guppy|aquarium|tank|tetra|koi|mach)\b|মাছ|অ্যাকোয়ারিয়াম|অ্যাকোরিয়াম/i,
  },
  {
    species: 'reptile',
    pattern: /\b(?:reptile|gecko|lizard|bearded\s*dragon|iguana|tortoise|turtle|snake)\b|সরীসৃপ|কচ্ছপ/i,
  },
  {
    species: 'farm_animal',
    pattern: /\b(?:goat|chagol|cow|goru|calf|sheep|duck|hash|hen|chicken|murgi|horse|ghora|buffalo|farm\s*animal|livestock)\b|ছাগল|গরু|হাঁস|মুরগি|ঘোড়া|ভেড়া/i,
  },
];

export function resolveSpecies(query: string, explicitSpecies?: string): SupportedSpecies {
  const normalizedQuery = normalizeText(query);
  for (const entry of SPECIES_PATTERNS) {
    if (entry.pattern.test(normalizedQuery)) {
      return entry.species;
    }
  }

  const normalizedExplicit = (explicitSpecies || '').toLowerCase().trim().replace(/[\s-]+/g, '_');
  const directMap: Record<string, SupportedSpecies> = {
    dog: 'dog',
    cat: 'cat',
    bird: 'bird',
    rabbit: 'rabbit',
    small_mammal: 'small_mammal',
    fish: 'fish',
    reptile: 'reptile',
    farm_animal: 'farm_animal',
  };

  return directMap[normalizedExplicit] ?? 'general';
}
