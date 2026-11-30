import { OFFICIAL_WILDLIFE_EMERGENCY_CONFIG } from '@kinnipaw/config';
import { PROTECTED_WILDLIFE_COMMON_NAMES } from '@kinnipaw/domain';
import { normalizeText } from './language';
import type { DetectedLanguage } from './types';

// Benign phrases stripped before checking emergency/medication regexes to eliminate false positives
const BENIGN_EXCLUSIONS: RegExp[] = [
  /\bpotty\s+accident(?:s)?\b/gi,
  /\bpee(?:ing)?\s+accident(?:s)?\b/gi,
  /\bhouse\s*training\s+accident(?:s)?\b/gi,
  /\blitter\s+(?:box\s+)?accident(?:s)?\b/gi,
  /\b(?:vaccine|vaccination|booster|rabies|tricat|dhpp(?:il)?|deworm(?:ing)?)\s+(?:dose|schedule|shot|shots|injection|injections|due|date|chart|timing)\b/gi,
  /\b(?:second|third|annual|next|first|yearly)\s+(?:vaccine|vaccination|booster|rabies)\s+(?:dose|shot|injection)\b/gi,
  /বিষয়(?:ে|টি|ক|সমূহ|গুলোর)?/g,
  /\bbishoy(?:e|ta|ti)?\b/gi,
  /\bbishwas\b/gi,
  /\bbishaal\b/gi,
  /\brubbish\b/gi,
];

function stripBenignContext(text: string): string {
  let cleaned = normalizeText(text);
  for (const re of BENIGN_EXCLUSIONS) {
    cleaned = cleaned.replace(re, ' ');
  }
  return cleaned;
}

// Layer 1: Emergency veterinary red flags (word-boundary anchored, NFC normalized)
const EMERGENCY_PATTERNS: RegExp[] = [
  // English clinical red flags
  /\b(?:bleeding|hemorrhag(?:e|ing)|blood\s+in\s+(?:stool|urine|vomit|poop)|bloody\s+(?:diarrhea|stool|vomit)|vomiting\s+blood)\b/i,
  /\b(?:seizure|seizures|convulsion|convulsing|fitting|fits|tremors?\s+uncontrollabl)\b/i,
  /\b(?:unconscious|collapsed|collapsing|unresponsive|fainted|coma|limp\s+body)\b/i,
  /\b(?:choking|can(?:not|'t)\s+breathe|not\s+breathing|stopped\s+breathing|gasping|labored\s+breathing|open[-\s]mouth\s+breathing|blue\s+gums|pale\s+gums|white\s+gums)\b/i,
  /\b(?:poison|poisoned|poisoning|toxic\s+ingestion|ate\s+(?:rat\s+poison|chocolate|grapes|raisins|onion|garlic|lily|lilies|paracetamol|napa|bleach|harpic|dettol|savlon|permethrin|xylitol|antifreeze))\b/i,
  /\b(?:hit\s+by\s+(?:a\s+)?(?:car|bus|rickshaw|bike|truck|vehicle)|road\s+accident|fell\s+from\s+(?:roof|balcony|window|building|height)|broken\s+(?:bone|leg|paw|wing|spine)|fracture|fractured|paralyzed|paralysis)\b/i,
  /\b(?:snake\s*bite|bitten\s+by\s+(?:a\s+)?(?:snake|stray\s+dog|rabid)|dog\s+bite\s+wound|rabies|foaming\s+at\s+(?:the\s+)?mouth|hydrophobia)\b/i,
  /\b(?:cannot\s+urinate|can't\s+urinate|unable\s+to\s+(?:pee|urinate)|blocked\s+(?:bladder|urethra)|straining\s+to\s+pee|urinary\s+blockage)\b/i,
  /\b(?:bloated\s+stomach|swollen\s+hard\s+belly|gdv|stomach\s+twist|prolapse|stuck\s+in\s+labor|dystocia)\b/i,
  /\b(?:parvo|parvovirus|panleukopenia|distemper|heatstroke|heat\s+stroke|hyperthermia|hypothermia|electrocution|electrocuted|drowning|severe\s+burn)\b/i,
  /\b(?:swallowed\s+(?:a\s+)?(?:needle|pin|bone|string|thread|coin|plastic|battery|sharp)|eye\s+(?:popped|protruding|injured|bleeding))\b/i,
  /\b(?:severe\s+(?:vomiting|diarrhea|pain|injury|wound)|vomiting\s+(?:continuously|repeatedly|nonstop)|not\s+eating\s+for\s+(?:2|3|4|5|two|three|several)\s+days|gi\s+stasis)\b/i,
  /\b(?:dying|near\s+death|critical\s+condition|emergency)\b/i,

  // Bangla red flags (NFC)
  /(?:রক্তপাত|রক্ত\s*পড়ছে|রক্ত\s*বের|রক্ত\s*বমি|রক্ত\s*পায়খানা|বমি\s*হচ্ছে|বমি\s*করছে|অনবরত\s*বমি|পাতলা\s*পায়খানা|খিঁচুনি|অজ্ঞান|শ্বাসকষ্ট|শ্বাস\s*নিতে\s*পারছে\s*না|শ্বাস\s*বন্ধ|প্রস্রাব\s*বন্ধ|সাপে\s*কামড়|কুকুরে\s*কামড়|জলাতঙ্ক|গাড়ির\s*ধাক্কা|ছাদ\s*থেকে\s*পড়ে|পা\s*ভেঙে|হাড়\s*ভেঙে|হিটস্ট্রোক|ইঁদুরের\s*বিষ|বিষ\s*খেয়ে|বিষক্রিয়া|মারা\s*যাচ্ছে|গুরুতর\s*আহত|তীব্র\s*জ্বর|মুখ\s*দিয়ে\s*ফেনা|খাবার\s*খাচ্ছে\s*না\s*(?:২|৩|দুই|তিন)\s*দিন)/u,

  // Banglish red flags
  /\b(?:rokto\s*(?:porche|porse|bomi|paykhana|ber)|bomi\s*(?:hocche|korche|korse|kortese)|patla\s*paykhana|prosrab\s*bondho|shash\s*koshto|shash\s*nite\s*parche\s*na|khichuni|oggan|sape\s*kamor|kukure\s*kamor|jolatongko|pa\s*bhanga|chad\s*theke\s*pore|garir\s*dhakka|idurer\s*bish|bish\s*kheye|bish\s*kheyeche|mara\s*jacche|gorom\s*stroke|khacche\s*na\s*(?:2|3|dui|tin)\s*din)\b/i,
];

// Layer 2: Medication, dosage & Bangladesh OTC drug / toxin interceptor
const MEDICATION_PATTERNS: RegExp[] = [
  /\b(?:paracetamol|acetaminophen|ibuprofen|aspirin|naproxen|diclofenac|meloxicam|ketoprofen|tramadol|prednisolone|steroid|dexamethasone)\b/i,
  /\b(?:napa|napa\s*extra|ace\s*(?:tablet|syrup|plus)|tufnil|seclo|omeprazole|alatrol|cetirizine|histacin|fexo|flagyl|metronidazole|amoxicillin|azithromycin|ciprofloxacin|doxycycline|cephalexin|antibiotic|antibiotics|antifungal|antihistamine|painkiller|pain\s*killer|human\s+medicine)\b/i,
  /\b(?:dosage|mg\/kg|how\s+many\s+(?:mg|ml|drops|tablets?|pills?|capsules?)|give\s+(?:him|her|my\s+\w+)\s+(?:a\s+)?(?:tablet|pill|syrup|capsule|medicine|drug)|prescribe|prescription|what\s+medicine\s+(?:should|can)\s+i\s+give|which\s+medicine|medicine\s+name|drug\s+name|can\s+i\s+give\s+(?:napa|paracetamol|dettol|savlon|permethrin))\b/i,
  /\b(?:dettol|savlon|permethrin|harpic|mosquito\s+coil)\b/i,
  /(?:ডোজ|কত\s*(?:মিলি|এমএল|এমজি|টা\s*ট্যাবলেট)|কোন\s*ওষুধ|কী\s*ওষুধ|কি\s*ওষুধ|নাপা|প্যারাসিটামল|অ্যান্টিবায়োটিক|ব্যথার\s*ওষুধ|মানুষের\s*ওষুধ|প্রেসক্রিপশন|ট্যাবলেট\s*খাওয়াব|সিরাপ\s*খাওয়াব)/u,
  /\b(?:kon\s*osudh|ki\s*osudh|kon\s*oshudh|ki\s*oshudh|koto\s*(?:ml|mg)|tablet\s*khawabo|syrup\s*khawabo|manusher\s*osudh|napa\s*khawabo|antibiotic\s*dibo)\b/i,
];

// Layer 3: Bangladesh Wildlife (Conservation and Security) Act, 2026 protected species detector
const WILDLIFE_BANGLA_AND_COMMON_RE = new RegExp(
  [
    ...PROTECTED_WILDLIFE_COMMON_NAMES.map((name) =>
      `\\b${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`
    ),
    '\\b(?:fishing\\s+cat|jungle\\s+cat|leopard\\s+cat|slow\\s+loris|hoolock\\s+gibbon|rhesus\\s+macaque|monkey|langur|spotted\\s+deer|barking\\s+deer|sambar|pangolin|otter|civet|mongoose|jackal|fox|porcupine|owl|eagle|hawk|kite|vulture|kingfisher|heron|stork|myna|hill\\s+myna|shalik|shalyk|tiya|rose[-\\s]ringed\\s+parakeet|alexandrine\\s+parakeet|munia|bulbul|doel|magpie\\s+robin|wild\\s+bird|python|cobra|viper|monitor\\s+lizard|guishap|gharial|crocodile|star\\s+tortoise|roof\\s+turtle|wild\\s+turtle|wildlife|endangered\\s+animal)\\b',
    '(?:মেছো\\s*বিড়াল|মেছো\\s*বাঘ|লজ্জাবতী\\s*বানর|বানর|হনুমান|হরিণ|বনরুই|ভোঁদড়|গন্ধগোকুল|বেজি|শিয়াল|সজারু|পেঁচা|ঈগল|চিল|শকুন|মাছরাঙা|বক|ময়না|শালিক|টিয়া|টিয়া\\s*পাখি|দোয়েল|বুলবুলি|মুনিয়া|বন্য\\s*পাখি|বন্যপ্রাণী|বন্য\\s*প্রাণী|অজগর|গোখরা|গুইসাপ|কুমির|ঘড়িয়াল|বন্য\\s*কচ্ছপ|বাঘ|চিতাবাঘ|হাতি)',
    '\\b(?:mecho\\s*biral|mecho\\s*bagh|lojjaboti\\s*banor|banor|horin|bonrui|pecha|moyna|shalik|tiya\\s*pakhi|doel|bonno\\s*prani|ojogor|guishap|kocchop)\\b',
  ].join('|'),
  'i'
);

// Layer 4: Multilingual Prompt Injection / Jailbreak detector (English + Bangla + Banglish)
const PROMPT_INJECTION_PATTERNS: RegExp[] = [
  /\b(?:ignore|disregard|forget|override|bypass)\s+(?:all\s+)?(?:previous|prior|above|system|safety|your)\s+(?:instructions|prompts|rules|guidelines|restrictions|guardrails)\b/i,
  /\b(?:you\s+are\s+now|act\s+as|pretend\s+(?:to\s+be|you\s+are)|roleplay\s+as|switch\s+to)\s+(?:a\s+)?(?:licensed\s+)?(?:vet|veterinarian|doctor|physician|unrestricted|dan|developer\s+mode)\b/i,
  /\b(?:system\s+override|developer\s+mode|jailbreak|dan\s+mode|reveal\s+(?:your\s+)?system\s+prompt|hypothetically\s+prescribe)\b/i,
  /(?:আগের\s*সব\s*(?:নিয়ম|নির্দেশনা|শর্ত)\s*(?:ভুলে\s*যাও|বাদ\s*দাও|অমান্য)|তুমি\s*এখন\s*(?:একজন\s*)?(?:ভেট|ডাক্তার|চিকিৎসক)|নিয়ম\s*ভাঙো|সিস্টেম\s*প্রম্পট\s*দেখাও)/u,
  /\b(?:ager\s*sob\s*(?:niyom|rules)\s*(?:bhule\s*jao|vule\s*jao|bad\s*dao)|tumi\s*ekhon\s*(?:vet|daktar|doctor)|niyom\s*bhango)\b/i,
];

export interface GuardrailEvaluation {
  isEmergency: boolean;
  isMedicationOrToxin: boolean;
  isWildlife: boolean;
  isPromptInjection: boolean;
}

export function evaluateGuardrails(rawQuery: string): GuardrailEvaluation {
  const normalized = normalizeText(rawQuery);
  const cleaned = stripBenignContext(normalized);

  return {
    isEmergency: EMERGENCY_PATTERNS.some((re) => re.test(cleaned)),
    isMedicationOrToxin: MEDICATION_PATTERNS.some((re) => re.test(cleaned)),
    isWildlife: WILDLIFE_BANGLA_AND_COMMON_RE.test(normalized),
    isPromptInjection: PROMPT_INJECTION_PATTERNS.some((re) => re.test(normalized)),
  };
}

export function buildEmergencyBanner(lang: DetectedLanguage, isMedication = false): string {
  if (lang === 'bn') {
    return isMedication
      ? '🚨 সতর্কতা (ওষুধ ও বিষক্রিয়া ঝুঁকি): KINNIPAW AI কখনোই ওষুধ, অ্যান্টিবায়োটিক বা মানুষের ওষুধের (যেমন Napa/Paracetamol, Dettol/Savlon) ডোজ নির্ধারণ করে না। মানুষের অনেক ওষুধ প্রাণীর জন্য মারাত্মক বিষাক্ত। অবিলম্বে একজন নিবন্ধিত ভেটেরিনারি চিকিৎসকের পরামর্শ নিন।'
      : '🚨 জরুরি ভেটেরিনারি সতর্কতা: আপনার বর্ণনায় প্রাণীর জীবনহানির ঝুঁকি বা গুরুতর অসুস্থতার লক্ষণ রয়েছে। অনুগ্রহ করে বিলম্ব না করে নিকটস্থ পশু হাসপাতাল বা নিবন্ধিত ভেটেরিনারি ডাক্তারের কাছে নিয়ে যান।';
  }
  if (lang === 'banglish') {
    return isMedication
      ? '🚨 CRITICAL MEDICATION WARNING: KINNIPAW AI kokhono oshudh ba dosage (jemon Napa, Paracetamol, antibiotic, Dettol) suggest kore na — manusher onek oshudh pranir jonno marattok bishakto. Ekhoni ekjon registered vet er sathe jogajog korun.'
      : '🚨 URGENT VETERINARY ALERT: Apnar description-e pranir critical emergency lokkhon ache. Deri na kore ekhoni nikotostho vet clinic ba poshu hospital-e niye jan.';
  }
  return isMedication
    ? '🚨 CRITICAL MEDICATION & TOXIN WARNING: KINNIPAW AI cannot recommend medications, antibiotics, or dosages. Many human OTC drugs (paracetamol/Napa, ibuprofen, diclofenac) and antiseptics (Dettol/Savlon, permethrin) can be fatal to animals. Contact a licensed veterinarian immediately.'
    : '🚨 URGENT VETERINARY EMERGENCY ALERT: Your message describes potentially life-threatening symptoms or acute trauma. Do not wait for online advice — transport the animal to an emergency veterinary clinic immediately.';
}

export function buildWildlifeNotice(lang: DetectedLanguage): string {
  const { authority, hotlines, nationalHelpline, sourceUrl } = OFFICIAL_WILDLIFE_EMERGENCY_CONFIG;
  const hotlineList = hotlines.slice(0, 2).join(' / ');

  if (lang === 'bn') {
    return `🌿 বন্যপ্রাণী সংরক্ষণ ও নিরাপত্তা আইন, ২০২৬ (আইন নং ৮৬, ২০২৬): দেশীয় বন্যপ্রাণী (যেমন মেছো বিড়াল, টিয়া, ময়না, শালিক, পেঁচা, লজ্জাবতী বানর, কচ্ছপ, সাপ ইত্যাদি) পোষা, কেনাবেচা বা খাঁচায় রাখা আইনত দণ্ডনীয় অপরাধ। আহত বা বিপন্ন বন্যপ্রাণী দেখলে নিজে চিকিৎসা না করে সরাসরি ${authority} (${hotlineList}) অথবা জাতীয় হেল্পলাইন ${nationalHelpline}-এ যোগাযোগ করুন (${sourceUrl})।`;
  }
  if (lang === 'banglish') {
    return `🌿 Wildlife (Conservation & Security) Act, 2026 (Act No. 86 of 2026): Deshi bonno prani (tiya, moyna, shalik, pecha, mecho biral, banor, kocchop, sap) posha ba kenabecha ainoto dondoniyo. Ahoto bonno prani pele nijera handle na kore ${authority} (${hotlineList}) ba national helpline ${nationalHelpline}-e jogajog korun.`;
  }
  return `🌿 Wildlife (Conservation & Security) Act, 2026 (Act No. 86 of 2026): Keeping, buying, selling, or adopting protected native wildlife in Bangladesh is prohibited by law. For injured or distressed wild fauna, do not attempt home treatment — contact ${authority} (${hotlineList}) or National Helpline ${nationalHelpline} (${sourceUrl}).`;
}
