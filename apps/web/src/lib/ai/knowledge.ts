import { normalizeText } from './language';
import type { CareTopic, DetectedLanguage, SupportedSpecies } from './types';

interface LocalizedEntry {
  en: string;
  bn: string;
  banglish: string;
}

const TOPIC_PATTERNS: Array<{ topic: CareTopic; pattern: RegExp }> = [
  {
    topic: 'neonatal',
    pattern: /\b(?:newborn|orphan(?:ed)?|neonatal|bottle\s*feed|kmr|kitten\s+milk|puppy\s+milk|unweaned|eyes?\s+closed|motherless|found\s+(?:a\s+)?(?:baby|tiny)\s+(?:kitten|puppy|bird|chick))\b|নবজাতক|অনাথ|দুধ\s*খাওয়ানো|চোখ\s*ফোটেনি|ছোট\s*বাচ্চা|\b(?:choto\s*baccha|dudh\s*khawabo|ma\s*chara|orphan)\b/i,
  },
  {
    topic: 'seasonal_bd',
    pattern: /\b(?:heat|hot\s+weather|summer|heatwave|monsoon|rainy|rain|humid|humidity|load\s*shedding|winter|cold\s+weather|cooling|dehydrat|bangladesh\s+weather)\b|গরম|গ্রীষ্ম|বর্ষা|বৃষ্টি|শীত|লোডশেডিং|তাপপ্রবাহ|\b(?:gorom|borsha|brishti|sheet|load\s*shedding|thanda)\b/i,
  },
  {
    topic: 'vaccination',
    pattern: /\b(?:vaccin|booster|rabies\s+(?:shot|schedule|vaccine)|tricat|dhpp(?:il)?|fvrcp|immuniz|tika|shot\s+schedule|when\s+to\s+vaccinate)\b|টিকা|ভ্যাকসিন|জলাতঙ্ক\s*টিকা|\b(?:tika|vaccine|booster)\b/i,
  },
  {
    topic: 'parasites',
    pattern: /\b(?:deworm|worm|worms|flea|fleas|tick|ticks|mite|mites|lice|parasite|mange|fungal|ringworm|ear\s*mite)\b|কৃমি|উকুন|আঁটুলি|এঁটুল|পোকা|ফাঙ্গাল|\b(?:krimi|ukun|tick|flea|poka|fungal)\b/i,
  },
  {
    topic: 'spay_neuter',
    pattern: /\b(?:spay|neuter|steriliz|castrat|in\s+heat|mating|pregnant|pregnancy|breeding|desex)\b|বন্ধ্যাকরণ|নিউটার|স্পে|হিট\s*পিরিয়ড|গর্ভবতী|\b(?:spay|neuter|pregnant|heat\s*e\s*ache)\b/i,
  },
  {
    topic: 'nutrition',
    pattern: /\b(?:foods?|diet|feed|feeding|eat|eating|nutrition|meal|meals|treat|treats|water|drink|milk|rice|fish|chicken|meat|kibble|pellet|pellets|hay|vegetables?|fruits?|toxic\s+foods?|safe\s+to\s+eat|can\s+(?:dogs?|cats?|birds?|rabbits?)\s+eat)\b|খাবার|খাদ্য|খাওয়া|ডায়েট|পুষ্টি|দুধ|ভাত|মাছ|মাংস|পানি|\b(?:khabar|khaway|khawabo|khaoyabo|khay|khete|bhat|mach|mangsho|dudh|pani|diet)\b/i,
  },
  {
    topic: 'grooming',
    pattern: /\b(?:groom|bath|bathe|bathing|wash|shampoo|brush|brushing|shedding|fur|coat|nail|claw|trim|ear\s+clean|dental|teeth|tooth|hairball|bath\s+routine)\b|গোসল|শ্যাম্পু|লোম|নখ|দাঁত|কান\s*পরিষ্কার|গ্রুমিং|\b(?:gosol|shampoo|lom|nokh|dat|kan\s*porishkar|grooming)\b/i,
  },
  {
    topic: 'training',
    pattern: /\b(?:train|training|potty|litter|toilet|housebreak|obedience|barking|biting|scratching|chewing|behavior|behaviour|socializ|leash|recall|aggression|fearful|anxiety|positive\s+reinforcement)\b|প্রশিক্ষণ|ট্রেনিং|লিটার|পটি|কামড়|আচরণ|ঘেউ|\b(?:training|potty|litter|kamor|shekha|shekhabo|achoron)\b/i,
  },
  {
    topic: 'enrichment',
    pattern: /\b(?:enrichment|exercise|play|playing|toy|toys|bored|boredom|walk|walking|activity|mental\s+stimulation|scratching\s+post|perch|foraging)\b|খেলা|ব্যায়াম|হাঁটা|খেলনা|বিনোদন|\b(?:khela|hata|exercise|toy|bored)\b/i,
  },
  {
    topic: 'housing',
    pattern: /\b(?:cage|enclosure|tank|aquarium|bed|bedding|balcony|netting|indoor|outdoor|shelter|ventilation|filter|temperature|substrate|habitat)\b|খাঁচা|বাসস্থান|ব্যালকনি|নেট|অ্যাকোয়ারিয়াম|ঘরে\s*রাখা|\b(?:khacha|balcony|net|tank|aquarium|ghore\s*rakha)\b/i,
  },
  {
    topic: 'adoption_rescue',
    pattern: /\b(?:adopt|adoption|rescue|rescued|stray|community\s+dog|community\s+cat|foster|rehome|new\s+home|first\s+day|checklist|prepare\s+home|decompression)\b|দত্তক|অ্যাডপশন|উদ্ধার|রেসকিউ|রাস্তার\s*কুকুর|রাস্তার\s*বিড়াল|\b(?:adopt|adoption|rescue|foster|rastar\s*kukur|rastar\s*biral|notun\s*basha)\b/i,
  },
];

export function detectTopics(rawQuery: string): CareTopic[] {
  const normalized = normalizeText(rawQuery);
  const matched: CareTopic[] = [];
  for (const item of TOPIC_PATTERNS) {
    if (item.pattern.test(normalized)) {
      matched.push(item.topic);
    }
  }
  return matched.length > 0 ? matched.slice(0, 2) : ['general'];
}

// Comprehensive species × topic knowledge matrix tailored for Bangladesh guardians
const SPECIES_KNOWLEDGE: Record<SupportedSpecies, Partial<Record<CareTopic, LocalizedEntry>>> = {
  dog: {
    nutrition: {
      en: 'Feed dogs a balanced, life-stage-appropriate diet (complete commercial dog food or vet-formulated boiled lean chicken/fish without bones, plain rice, and safe vegetables like pumpkin/carrot) split into 2 meals for adults or 3–4 meals for puppies, with fresh clean water always available. Strictly avoid toxic foods: chocolate, grapes/raisins, onions, garlic, xylitol, heavily spiced/oily curries, and cooked splintering bones.',
      bn: 'কুকুরের বয়স অনুযায়ী সুষম খাবার দিন (মানসম্মত কমার্শিয়াল ডগ ফুড অথবা হাড়-মসলাবিহীন সেদ্ধ মুরগি/মাছ, সাদা ভাত ও মিষ্টিকুমড়া/গাজর — ভেট পরামর্শ অনুযায়ী)। প্রাপ্তবয়স্ক কুকুরকে দিনে ২ বার ও ছানাকে ৩–৪ বার খাওয়ান এবং সবসময় পরিষ্কার পানি রাখুন। চকলেট, আঙুর/কিশমিশ, পেঁয়াজ, রসুন, তেল-মসলাযুক্ত খাবার এবং রান্না করা ধারালো হাড় কখনোই দেবেন না।',
      banglish: 'Kukurer boyosh onujayi sushomo khabar din (complete dog food ba har-moshla chara seddho murgi/mach, shada bhat, kumra/gajor). Adult kukurke dine 2 bar ebong chana-ke 3-4 bar khawan, ar sobshomoy porishkar pani rakhun. Chocolate, angur/kishmish, peyaj, roshun, tel-moshla khabar ar ranna kora har kokhono diben na.',
    },
    grooming: {
      en: 'Brush Deshi/short-haired dogs 1–2 times weekly and long-coated breeds daily to prevent mats. Bathe every 3–6 weeks using a mild pH-balanced dog shampoo (never human shampoo or Dettol/Savlon), dry ears thoroughly afterward to prevent monsoon ear infections, trim nails regularly, and brush teeth with canine-safe enzymatic toothpaste.',
      bn: 'দেশি বা ছোট লোমের কুকুরকে সপ্তাহে ১–২ বার এবং লম্বা লোমের কুকুরকে প্রতিদিন ব্রাশ করুন। প্রতি ৩–৬ সপ্তাহে একবার ডগ-সেফ শ্যাম্পু দিয়ে গোসল করান (মানুষের শ্যাম্পু বা ডেটল/স্যাভলন কখনো নয়)। গোসলের পর কান ভালোভাবে শুকিয়ে নিন, নিয়মিত নখ কাটুন এবং কুকুরের উপযোগী টুথপেস্ট দিয়ে দাঁত পরিষ্কার রাখুন।',
      banglish: 'Deshi ba choto lomer kukurke shoptah-e 1-2 bar ar lomba lomer kukurke protidin brush korun. Proti 3-6 shoptah-e dog-safe shampoo diye gosol koran (manusher shampoo ba Dettol/Savlon noy). Gosoler por kan bhalo kore shukaben ebong niyomito nokh o dat porishkar rakhun.',
    },
    training: {
      en: 'Use reward-based positive reinforcement (small safe treats, praise, play) in short 5–10 minute sessions; never use physical punishment or shouting. For potty training, take puppies out immediately after waking, eating, drinking, and playing, and clean indoor accidents with an enzymatic cleaner so lingering odor does not trigger repeat marking.',
      bn: 'কুকুরকে প্রশিক্ষণের জন্য পজিটিভ রিইনফোর্সমেন্ট (ছোট নিরাপদ ট্রিট, আদর ও প্রশংসা) ব্যবহার করে প্রতিদিন ৫–১০ মিনিট অনুশীলন করুন; মারধর বা চিৎকার কখনোই নয়। পটি ট্রেনিংয়ের জন্য ঘুম থেকে ওঠা, খাওয়া ও খেলার পরপরই নির্দিষ্ট জায়গায় নিয়ে যান এবং ঘরের ভেতর দুর্ঘটনা হলে এনজাইমেটিক ক্লিনার দিয়ে গন্ধ দূর করুন।',
      banglish: 'Kukurer training-er jonno positive reinforcement (choto treat, ador, proshongsha) bebohar kore protidin 5-10 min practice korun; mardhor ba chitkar noy. Potty training-er jonno ghum theke otha, khawa ebong khelar porpori nirdishto jaygay niye jan.',
    },
    enrichment: {
      en: 'Provide daily leashed walks during cooler early-morning or evening hours, sniff-walks for mental fatigue, safe chew toys, puzzle feeders, and hide-and-seek treat games. Mental stimulation tires dogs safely even in Dhaka apartments.',
      bn: 'ভোর বা সন্ধ্যার ঠান্ডা সময়ে প্রতিদিন লিশে হাঁটতে নিয়ে যান। নিরাপদ চিউ টয়, পাজল ফিডার, ঘ্রাণ খোঁজার খেলা ও সংক্ষিপ্ত ট্রেনিং অ্যাপার্টমেন্টে থাকা কুকুরের মানসিক ও শারীরিক সুস্থতার জন্য দারুণ কার্যকর।',
      banglish: 'Bhor ba shondhar thanda shomoye protidin leash-e hatate niye jan. Safe chew toy, puzzle feeder, ar sniff-game apartment-e thaka kukurer mental o physical health-er jonno khub bhalo.',
    },
    vaccination: {
      en: 'Typical preventive dog vaccination awareness in Bangladesh includes core DHPPiL (Distemper, Hepatitis, Parvovirus, Parainfluenza, Leptospirosis) starting around 6–8 weeks with puppy boosters every 3–4 weeks until ~16 weeks, plus Rabies vaccination around 12–16 weeks followed by annual boosters. Confirm the exact calendar and booster eligibility with a licensed veterinarian.',
      bn: 'বাংলাদেশে কুকুরের সাধারণ প্রতিরোধমূলক টিকার তালিকায় সাধারণত ৬–৮ সপ্তাহ বয়সে DHPPiL (ডিস্টেম্পার, পার্ভো ইত্যাদি) শুরু করে ৩–৪ সপ্তাহ পরপর বুস্টার এবং ১২–১৬ সপ্তাহ বয়সে জলাতঙ্ক (Rabies) টিকা ও পরবর্তীতে বার্ষিক বুস্টার অন্তর্ভুক্ত থাকে। সঠিক তারিখ ও উপযোগিতা জানতে নিবন্ধিত ভেটেরিনারি ডাক্তারের সাথে কথা বলুন।',
      banglish: 'Bangladesh-e kukurer sadharon vaccine schedule-e 6-8 shoptah boyoshe DHPPiL (Parvo, Distemper) ar 12-16 shoptah boyoshe Rabies tika shuru hoy ebong bochore bochore booster lagay. Exact date confirm korte ekjon licensed vet-er sathe kotha bolun.',
    },
    parasites: {
      en: 'Routine parasite prevention protects against intestinal worms, ticks, fleas, and heartworm—especially important in humid Bangladesh weather. Inspect paws, ears, and belly after outdoor walks and ask a licensed vet for a weight-appropriate deworming and tick/flea schedule.',
      bn: 'বাংলাদেশের আর্দ্র আবহাওয়ায় কৃমি, আঁটুলি (tick) ও উকুন প্রতিরোধ খুবই জরুরি। বাইরে হাঁটার পর পা, কান ও পেট পরীক্ষা করুন এবং কুকুরের ওজন অনুযায়ী নিরাপদ কৃমিনাশক ও টিক/ফ্লি প্রতিরোধ সূচির জন্য ভেটেরিনারি ডাক্তারের পরামর্শ নিন।',
      banglish: 'Bangladesh-er moisture weather-e krimi, tick o flea prevention khub joruri. Baire hatar por pa, kan o pet check korun ebong ojon onujayi safe deworming o tick control schedule vet-er theke jene nin.',
    },
    spay_neuter: {
      en: 'Spaying or neutering (typically discussed with a vet around 6–12 months depending on breed size) prevents unplanned litters, reduces roaming and fighting, and lowers risks of pyometra and certain reproductive cancers. Consult an accredited vet clinic for pre-surgical health checks.',
      bn: 'সঠিক বয়সে (সাধারণত ৬–১২ মাস, জাত ও স্বাস্থ্য অনুযায়ী) বন্ধ্যাকরণ (spay/neuter) করলে অনাকাঙ্ক্ষিত বাচ্চা, পালাবার প্রবণতা ও জরায়ুর সংক্রমণসহ নানা ঝুঁকি কমে। সার্জারির আগে ভেট ক্লিনিকে স্বাস্থ্য পরীক্ষা করিয়ে নিন।',
      banglish: 'Shothik boyoshe (sadharonoto 6-12 mash) spay/neuter korale unplanned litter, maramari ebong pyometra-r moto rog-er jhuki kome. Pre-surgical checkup-er jonno verified vet clinic-e jogajog korun.',
    },
    seasonal_bd: {
      en: 'Bangladesh heatwaves (35–42°C) pose severe heatstroke risks for dogs, especially brachycephalic breeds (Pug, Shih Tzu). Walk only before 7 AM or after sunset, test pavement with the back of your hand, keep multiple cool water bowls during load-shedding, use damp towels on paws/belly, and dry coats thoroughly during monsoon rains to prevent fungal dermatitis.',
      bn: 'বাংলাদেশের তীব্র গরমে (৩৫–৪২°সে.) কুকুরের হিটস্ট্রোকের ঝুঁকি খুব বেশি—বিশেষ করে পাগ বা লম্বা লোমের জাতের। সকাল ৭টার আগে বা সন্ধ্যার পর হাঁটান, হাত দিয়ে রাস্তার তাপ যাচাই করুন, লোডশেডিংয়ে ঠান্ডা পানির বাটি ও ভেজা তোয়ালে রাখুন এবং বর্ষায় বৃষ্টিতে ভিজলে লোম ভালোভাবে শুকিয়ে নিন যাতে ফাঙ্গাল সংক্রমণ না হয়।',
      banglish: 'Bangladesh-er tibro gorome (35-42°C) kukurer heatstroke-er jhuki onek beshi. Shokal 7tar agey ba shondhar por hatan, rastar tap haat diye check korun, load-shedding-e thanda pani o bheja towale rakhun, ar borshay bhijle lom bhalo kore shukaben.',
    },
    neonatal: {
      en: 'Orphaned newborn puppies (<4 weeks) cannot regulate body temperature or digest cow\'s milk. Keep them warm (~30–32°C gentle heat source with space to move away), feed only puppy milk replacer (never cow\'s milk or human formula) every 2–3 hours while belly-down, and gently stimulate elimination with a warm damp tissue after feeds. Have a vet assess them promptly.',
      bn: '৪ সপ্তাহের কম বয়সী মা-হারা কুকুরছানা নিজের শরীরের তাপ ধরে রাখতে পারে না এবং গরুর দুধ হজম করতে পারে না। হালকা উষ্ণতা বজায় রাখুন, কখনোই গরুর দুধ না দিয়ে শুধুমাত্র পাপি মিল্ক রিপ্লেসার ২–৩ ঘণ্টা পরপর উপুড় অবস্থায় খাওয়ান এবং খাওয়ানোর পর কুসুম গরম ভেজা টিস্যু দিয়ে মল-মূত্র ত্যাগে সাহায্য করুন। দ্রুত ভেটের পরামর্শ নিন।',
      banglish: '4 shoptaher kom boyoshi ma-hara kukurchanake kokhono gorur dudh diben na—shudhu puppy milk replacer pet-er bhor diye 2-3 ghonta porpor khawan, halka gorom rakhun, ar vet-er poramorsho nin.',
    },
    adoption_rescue: {
      en: 'When adopting or fostering a rescued dog, follow the 3-3-3 decompression rule: 3 days to decompress in a quiet room, 3 weeks to learn daily routines, and 3 months to feel fully secure. Schedule a routine vet checkup before introducing them to resident animals and adopt strictly through verified, zero-commerce ethical channels.',
      bn: 'উদ্ধার করা বা দত্তক নেওয়া কুকুরের জন্য ৩-৩-৩ নিয়ম অনুসরণ করুন: প্রথম ৩ দিন শান্ত পরিবেশে মানিয়ে নেওয়া, ৩ সপ্তাহে দৈনন্দিন রুটিন শেখা এবং ৩ মাসে পূর্ণ আস্থা তৈরি হওয়া। বাসার অন্যান্য প্রাণীর সাথে মেশানোর আগে ভেট চেকআপ করান।',
      banglish: 'Adopt ba rescue kora kukurer jonno 3-3-3 rule follow korun: prothom 3 din shanto room-e set howa, 3 shoptah-e routine shekha, ar 3 mashe puro biswas toiri howa. Bashar onno pranir sathe meshate agey vet checkup koran.',
    },
  },

  cat: {
    nutrition: {
      en: 'Cats are obligate carnivores requiring high animal protein and essential taurine—never feed vegetarian diets or cow\'s milk (most cats are lactose-intolerant). Offer balanced wet/dry cat food or plain boiled chicken/fish (boneless, salt- and spice-free) with fresh water placed away from the litter box. Strictly avoid onions, garlic, chocolate, grapes, lilies, and raw river fish with bones.',
      bn: 'বিড়াল সম্পূর্ণ মাংসাশী প্রাণী; এদের উচ্চ প্রাণীজ প্রোটিন ও টরিন প্রয়োজন। বিড়ালকে কখনোই নিরামিষ খাবার বা গরুর দুধ দেবেন না (অধিকাংশ বিড়াল ল্যাকটোজ হজম করতে পারে না)। সুষম ক্যাট ফুড বা কাঁটা-মসলাবিহীন সেদ্ধ মুরগি/মাছ দিন এবং লিটার বক্স থেকে দূরে পরিষ্কার পানি রাখুন। পেঁয়াজ, রসুন, চকলেট, আঙুর ও লিলি ফুল বিড়ালের জন্য মারাত্মক বিষাক্ত।',
      banglish: 'Biral obligate carnivore—eder animal protein o taurine lagbe. Gorur dudh diben na (lactose intolerant hoy). Balanced wet/dry cat food ba kata-moshla chara seddho murgi/mach din ebong litter box theke dure fresh pani rakhun. Peyaj, roshun, chocolate, angur o lily ful biraler jonno marattok bishakto.',
    },
    grooming: {
      en: 'Healthy cats self-groom, so frequent baths are rarely needed unless soiled or advised by a vet. Brush short-haired cats weekly and Persian/long-haired cats daily to prevent painful mats and hairballs. Keep ears clean, trim only the clear claw tips, and NEVER use Dettol, Savlon, essential oils, or dog permethrin products on cats (they are fatal to felines).',
      bn: 'সুস্থ বিড়াল নিজেই নিজেকে পরিষ্কার রাখে, তাই প্রয়োজন ছাড়া ঘনঘন গোসল করাবেন না। দেশি বিড়ালকে সপ্তাহে ১ বার ও পার্সিয়ান/লম্বা লোমের বিড়ালকে প্রতিদিন ব্রাশ করুন যাতে জট ও হেয়ারবল না হয়। বিড়ালের শরীরে কখনোই ডেটল, স্যাভলন, এসেনশিয়াল অয়েল বা কুকুরের টিক-ড্রপ ব্যবহার করবেন না—এগুলো বিড়ালের জন্য প্রাণঘাতী।',
      banglish: 'Shustho biral nijei groom kore, tai proyojon chara ghono ghono gosol koraben na. Persian/lomba lomer biralke protidin brush korun. Birale kokhono Dettol, Savlon, essential oil ba kukurer permethrin tick drop diben na—egulo biraler jonno pran-ghati.',
    },
    training: {
      en: 'Provide at least N+1 unscented litter boxes (one per cat plus one extra) in quiet, accessible spots and scoop twice daily. Redirect furniture scratching using sturdy sisal scratching posts paired with praise or treats—never punish or spray cats with water, as stress causes urinary and behavioral issues.',
      bn: 'প্রতিটি বিড়ালের জন্য অন্তত একটি করে ও অতিরিক্ত আরও একটি সুগন্ধিবিহীন লিটার বক্স শান্ত জায়গায় রাখুন এবং দিনে ২ বার পরিষ্কার করুন। আসবাবপত্র আঁচড়ানো কমাতে স্ক্র্যাচিং পোস্ট দিন। বিড়ালকে কখনোই শাস্তি দেবেন না বা পানি ছিটিয়ে ভয় দেখাবেন না—মানসিক চাপে বিড়ালের ইউরিনারি সমস্যা হতে পারে।',
      banglish: 'Proti biraler jonno 1ta + extra 1ta unscented litter box shanto jaygay rakhun ebong dine 2 bar scoop korun. Furniture achranor bodole scratching post din. Biralke kokhono shasti ba pani chitiye bhoy dekhaben na.',
    },
    enrichment: {
      en: 'Indoor cats thrive on vertical climbing perches, window bird-watching behind secure balcony/window safety netting, wand-toy "hunt-catch-eat" sessions for 10–15 minutes twice daily, cardboard boxes, and food puzzle feeders.',
      bn: 'ঘরে থাকা বিড়ালের জন্য নিরাপদ ব্যালকনি ও জানালার নেট, উঁচু বসার জায়গা (cat perch), দিনে ২ বার ১০–১৫ মিনিট ওয়ান্ড-টয় দিয়ে খেলা এবং পাজল ফিডার মানসিক সুস্থতা বজায় রাখে।',
      banglish: 'Indoor biraler jonno balcony/window safety net, uchhu perch, dine 2 bar 10-15 min wand-toy khela ebong puzzle feeder khub bhalo enrichment dey.',
    },
    vaccination: {
      en: 'Preventive feline vaccination awareness in Bangladesh commonly includes FVRCP / Tricat Trio starting around 8–9 weeks with kitten boosters 3–4 weeks later, plus Rabies vaccination around 12–16 weeks and annual boosters. Always verify exact timing with a licensed veterinarian.',
      bn: 'বাংলাদেশে বিড়ালের সাধারণ প্রতিরোধমূলক টিকার মধ্যে ৮–৯ সপ্তাহ বয়সে Tricat Trio / FVRCP শুরু করে ৩–৪ সপ্তাহ পর বুস্টার এবং ১২–১৬ সপ্তাহে জলাতঙ্ক (Rabies) টিকা ও বার্ষিক বুস্টার অন্তর্ভুক্ত। সঠিক সূচি নিবন্ধিত ভেটের সাথে নিশ্চিত করুন।',
      banglish: 'Bangladesh-e biraler general vaccine schedule-e 8-9 shoptah boyoshe Tricat/FVRCP ar 12-16 shoptah boyoshe Rabies tika ebong annual booster thake. Licensed vet-er theke exact calendar confirm korun.',
    },
    parasites: {
      en: 'Even strictly indoor cats need regular vet-guided deworming and flea/ear-mite monitoring because parasite eggs enter on shoes and mosquitoes. Never apply dog-labeled flea/tick spot-ons (permethrin) to a cat.',
      bn: 'ঘরে থাকা বিড়ালেরও নিয়মিত ভেট-নির্দেশিত কৃমিনাশক ও ফ্লি/ইয়ার-মাইট চেক প্রয়োজন। কখনোই কুকুরের জন্য তৈরি ফ্লি/টিক ড্রপ বিড়ালের শরীরে দেবেন না।',
      banglish: 'Indoor biraler-o niyomito vet-guided deworming o ear-mite check dorkar. Kokhono kukurer tick/flea spot-on drop birale diben na.',
    },
    spay_neuter: {
      en: 'Spaying/neutering cats (often discussed around 5–7 months with a vet) prevents distressing heat cycles, spraying, roaming falls from balconies, mammary tumors, and pyometra. It is one of the highest-impact steps for urban feline welfare in Bangladesh.',
      bn: 'ভেটের পরামর্শে সাধারণত ৫–৭ মাস বয়সে বিড়ালকে স্পে/নিউটার করালে হিট সাইকেলের কষ্ট, স্প্রে করা, ব্যালকনি থেকে লাফিয়ে পড়ার ঝুঁকি ও জরায়ু/স্তন টিউমারের ঝুঁকি অনেক কমে।',
      banglish: 'Vet-er poramorshe 5-7 mash boyoshe cat spay/neuter korale heat cycle-er koshto, spraying, balcony theke pore jawar jhuki ebong tumor-er risk onek kome.',
    },
    seasonal_bd: {
      en: 'In Bangladesh summers, cats rarely pant unless dangerously overheated—keep shaded cross-ventilated rooms, ceramic cooling tiles, multiple water bowls (or fountains), and wet food for hydration. During monsoon, keep litter dry and check paws/chin for fungal spots. Never leave windows or balconies unnetted.',
      bn: 'বাংলাদেশের গরমে বিড়াল হাঁপাতে শুরু করলে তা বিপদের লক্ষণ হতে পারে। ছায়াযুক্ত বাতাস চলাচলের ঘর, একাধিক পানির বাটি ও ভেজা খাবার দিন। বর্ষায় লিটার শুকনো রাখুন, ফাঙ্গাল দাগ খেয়াল করুন এবং জানালা-ব্যালকনিতে অবশ্যই নিরাপদ নেট লাগান।',
      banglish: 'Bangladesh-er gorome biral hapanor lokkhon dekhale satorko hon—thanda room, multiple water bowls o wet food din. Borshay litter shukno rakhun ebong balcony-te oboshshoi safety net lagan.',
    },
    housing: {
      en: 'Cat-proof every balcony and open window with durable mesh/netting (high-rise falls are a top emergency in Dhaka/Chattogram). Keep lilies, mosquito coils, Dettol, strings/needles, and plastic bags completely out of reach.',
      bn: 'ঢাকা ও বড় শহরে ব্যালকনি থেকে পড়ে যাওয়া বিড়ালের অন্যতম বড় দুর্ঘটনা—তাই প্রতিটি জানালা ও ব্যালকনিতে মজবুত নেট লাগান। লিলি ফুল, মশার কয়েল, ডেটল, সুই-সুতা ও পলিথিন নাগালের বাইরে রাখুন।',
      banglish: 'Dhaka-r apartment-e balcony theke pore jawa biraler boro accident—tai window o balcony-te mojbood net lagan. Lily ful, moshar coil, Dettol, sui-shuta dure rakhun.',
    },
    neonatal: {
      en: 'Orphaned kittens (<4 weeks) require constant warmth (30–32°C wrapped warm water bottle with room to crawl off), Kitten Milk Replacer (KMR) ONLY—never cow\'s milk—fed belly-down every 2–3 hours, plus gentle warm-tissue stimulation to urinate/defecate after every feed. Seek veterinary assessment early.',
      bn: '৪ সপ্তাহের ছোট অনাথ বিড়ালছানাকে কখনোই গরুর দুধ দেবেন না। উষ্ণ কাপড়ে মুড়ে হালকা গরম রাখুন, ২–৩ ঘণ্টা পরপর উপুড় করে শুধুমাত্র কিটেন মিল্ক রিপ্লেসার (KMR) খাওয়ান এবং প্রতিবার খাওয়ানোর পর কুসুম গরম ভেজা টিস্যু দিয়ে প্রস্রাব-পায়খানায় সাহায্য করুন।',
      banglish: '4 shoptaher choto orphan kitten-ke kokhono gorur dudh diben na. Halka gorom rakhun, 2-3 ghonta porpor pet-er bhor diye shudhu Kitten Milk Replacer (KMR) khawan, ebong vet-er sathe jogajog korun.',
    },
  },

  bird: {
    nutrition: {
      en: 'For lawful domestic/captive companion birds (such as budgies, cockatiels, finches, domestic pigeons), offer species-appropriate pellets/seeds plus washed leafy greens and safe vegetables with daily fresh water. Strictly avoid avocado, chocolate, caffeine, alcohol, onion, garlic, salty foods, and fruit pits—and remember native wild Bangladeshi birds (tiya, moyna, shalik, doel) are legally protected under the Wildlife Act 2026.',
      bn: 'আইনসম্মত পোষা পাখির (যেমন বাজরিগার, ককাটেল, ফিঞ্চ, গৃহপালিত কবুতর) জন্য উপযোগী সিড মিক্স/পেলেট, ভালোভাবে ধোয়া শাকসবজি ও প্রতিদিন তাজা পানি দিন। অ্যাভোকাডো, চকলেট, পেঁয়াজ, রসুন ও লবণাক্ত খাবার সম্পূর্ণ নিষিদ্ধ। মনে রাখবেন: দেশীয় বন্য পাখি (টিয়া, ময়না, শালিক, দোয়েল) পোষা বন্যপ্রাণী আইন ২০২৬ অনুযায়ী দণ্ডনীয় অপরাধ।',
      banglish: 'Lawful domestic pakhir (budgie, cockatiel, finch, kobutor) jonno species-appropriate seed/pellet, dhowa shak-shobji ar daily fresh pani din. Avocado, chocolate, peyaj, roshun toxic. Deshi bonno pakhi (tiya, moyna, shalik) posha Wildlife Act 2026 onujayi nishiddho.',
    },
    grooming: {
      en: 'Domestic companion birds maintain feathers through dry preening and gentle misting with plain lukewarm water or a shallow bathing dish—never use soap, shampoo, or hairdryers. Provide varied natural untreated wooden perches to keep nails and feet healthy.',
      bn: 'পোষা পাখি নিজেরাই পালক পরিষ্কার করে; চাইলে সাধারণ কুসুম গরম পানি হালকা স্প্রে বা অগভীর বাটিতে গোসলের সুযোগ দিন—কখনোই সাবান, শ্যাম্পু বা হেয়ারড্রায়ার ব্যবহার করবেন না। পায়ের সুস্থতার জন্য বিভিন্ন মাপের প্রাকৃতিক কাঠের পার্ক দিন।',
      banglish: 'Pakhi nijei palok porishkar kore—chayle shudhu shada pani mist ba shallow bath dish din, kokhono shampoo ba hairdryer noy. Natural wooden perch din.',
    },
    housing: {
      en: 'Provide a spacious horizontal-bar cage away from kitchen fumes (non-stick PTFE/Teflon pans and mosquito coils are rapidly fatal to birds), direct AC drafts, and ceiling fans during supervised out-of-cage time. Clean droppings liners daily and provide 10–12 hours of quiet dark sleep.',
      bn: 'খাঁচা পর্যাপ্ত প্রশস্ত রাখুন এবং রান্নাঘরের ধোঁয়া (নন-স্টিক টেফলন প্যান ও মশার কয়েলের ধোঁয়া পাখির জন্য প্রাণঘাতী), সরাসরি এসি-র বাতাস ও চালু সিলিং ফ্যান থেকে দূরে রাখুন। প্রতিদিন খাঁচার ট্রে পরিষ্কার করুন এবং রাতে ১০–১২ ঘণ্টা নিরিবিলি ঘুম নিশ্চিত করুন।',
      banglish: 'Khacha boro rakhun ebong kitchen-er dhowa (non-stick Teflon pan, moshar coil) ar chalu ceiling fan theke dure rakhun. Protidin tray porishkar korun ebong 10-12 ghonta shanto ghum din.',
    },
    enrichment: {
      en: 'Rotate safe shreddable paper/wood foraging toys, natural perches, and gentle vocal interaction so domestic birds stay mentally stimulated and avoid feather-plucking.',
      bn: 'নিরাপদ কাঠ বা কাগজের ফরেজিং খেলনা ও প্রাকৃতিক পার্ক পরিবর্তন করে দিন যাতে পাখি একঘেয়েমিতে পালক না ছেঁড়ে।',
      banglish: 'Safe paper/wood foraging toy ebong natural perch rotate korun jate pakhi bored hoye palok na chere.',
    },
  },

  rabbit: {
    nutrition: {
      en: 'Domestic rabbits need 80%+ unlimited fresh grass hay (timothy/orchard hay) every day to keep teeth worn and gut moving, ~10–15% fresh leafy greens (coriander, romaine, mint), a small measured portion of plain rabbit pellets, and fresh water in a heavy bowl. Avoid iceberg lettuce, bread, rice, biscuits, onion, garlic, and sugary treats—if a rabbit stops eating or pooping for 12+ hours, treat it as an urgent GI stasis veterinary emergency.',
      bn: 'গৃহপালিত খরগোশের খাবারের ৮০%-এর বেশি প্রতিদিন পর্যাপ্ত শুকনো ঘাস/হে (hay) হওয়া জরুরি, সাথে ১০–১৫% নিরাপদ শাকপাতা (ধনেপাতা, পুদিনা, লেটুস—আইসবার্গ নয়), অল্প খরগোশের পেলেট ও ভারী বাটিতে পরিষ্কার পানি। ভাত, রুটি, বিস্কুট, পেঁয়াজ ও মিষ্টি খাবার দেবেন না। খরগোশ ১২+ ঘণ্টা খাওয়া বা পায়খানা বন্ধ করলে দ্রুত ভেটের কাছে নিন (GI stasis)।',
      banglish: 'Khorgosher khabarer 80%+ daily unlimited grass hay howa joruri, sathe safe shak-pata (dhonepata, pudina) ebong fresh pani. Bhat, ruti, biscuit, chini diben na. 12+ ghonta khawa ba paykhana bondho thakle ekhoni vet-e nin (GI stasis).',
    },
    grooming: {
      en: 'NEVER give a rabbit a full wet bath—water submersion can trigger lethal shock and hypothermia. Instead, gently brush fur (daily during molting to prevent hair blockages), spot-clean soiled fur with a lightly damp warm cloth, and keep nails trimmed carefully.',
      bn: 'খরগোশকে কখনোই পানিতে চুবিয়ে গোসল করাবেন না—এতে প্রাণঘাতী শক বা হাইপোথার্মিয়া হতে পারে। এর বদলে নরম ব্রাশ দিয়ে লোম আঁচড়ে দিন, ময়লা লাগলে সামান্য ভেজা কাপড় দিয়ে মুছে দিন এবং নিয়মিত নখ ছাঁটুন।',
      banglish: 'Khorgoshke kokhono panite chubiye gosol koraben na—shock ba hypothermia hote pare! Soft brush diye lom achre din ebong moyla lagle alpo bheja kapor diye muche din.',
    },
    housing: {
      en: 'House domestic rabbits indoors in a spacious exercise pen with solid soft flooring (never wire-bottom cages, which cause painful sore hocks), a litter tray filled with paper bedding + hay, hiding boxes, and chew-proofed electrical cords. Keep cool in Bangladesh summers using ceramic tiles and shade.',
      bn: 'খরগোশকে তারের জালযুক্ত মেঝেতে নয় বরং সমতল নরম মেঝেসহ প্রশস্ত ঘেরা জায়গায় রাখুন, যেখানে হে-সহ লিটার ট্রে ও লুকানোর বাক্স থাকবে। ইলেকট্রিক তার ঢেকে রাখুন এবং বাংলাদেশের গরমে ঠান্ডা টাইলস ও ছায়াযুক্ত পরিবেশ নিশ্চিত করুন।',
      banglish: 'Khorgoshke wire-bottom khachay noy, soft solid floor-shoho boro indoor pen-e rakhun, electric wire cover korun ebong gorome cool ceramic tile o chaya din.',
    },
    training: {
      en: 'Rabbits naturally litter-train easily: place a low litter tray lined with rabbit-safe paper litter and fresh hay (rabbits love to munch hay while using the tray). Spaying/neutering dramatically improves litter habits and prevents uterine cancer in females.',
      bn: 'খরগোশ সহজেই লিটার ট্রেনিং শেখে: কাগজের লিটার ও তাজা হে-সহ নিচু ট্রে রাখুন। ভেটের পরামর্শে স্পে/নিউটার করালে লিটার অভ্যাস ভালো হয় এবং স্ত্রী খরগোশের জরায়ু ক্যান্সারের ঝুঁকি কমে।',
      banglish: 'Khorgosh shohojei litter train hoy: paper litter ar fresh hay shoho tray rakhun. Vet-er poramorshe spay/neuter korale litter habit bhalo hoy.',
    },
  },

  small_mammal: {
    nutrition: {
      en: 'Diet depends on species: guinea pigs need unlimited hay plus daily Vitamin C-rich vegetables (bell pepper, coriander) because they cannot synthesize Vitamin C; hamsters need balanced seed/pellet mixes with tiny safe veg portions and constant fresh water. Avoid citrus for hamsters, onion, garlic, and sugary human snacks.',
      bn: 'প্রজাতিভেদে খাবার ভিন্ন: গিনিপিগের প্রতিদিন পর্যাপ্ত হে এবং ভিটামিন সি সমৃদ্ধ সবজি (ক্যাপসিকাম, ধনেপাতা) অপরিহার্য; হ্যামস্টারের জন্য সুষম সিড/পেলেট মিক্স ও পরিষ্কার পানি দিন। পেঁয়াজ, রসুন ও মিষ্টি মানুষের খাবার এড়িয়ে চলুন।',
      banglish: 'Guinea pig-er daily hay ebong Vitamin C shobji (capsicum, dhonepata) khub joruri; hamster-er jonno balanced seed/pellet mix ar fresh pani din. Peyaj, roshun, mishti snack diben na.',
    },
    housing: {
      en: 'Use deep unscented paper or aspen bedding (avoid dusty pine/cedar shavings), solid-surface exercise wheels (for hamsters), hideouts, and draft-free indoor ventilation away from direct Bangladesh afternoon heat.',
      bn: 'ধুলোহীন কাগজ বা নিরাপদ বেডিং, নিরেট চাকা (হ্যামস্টারের জন্য) ও লুকানোর ঘর দিন এবং দুপুরের কড়া রোদ ও গরম থেকে দূরে ঠান্ডা জায়গায় রাখুন।',
      banglish: 'Unscented paper bedding, solid wheel (hamster), hideout din ebong dupurer gorom theke dure shanto thanda jaygay rakhun.',
    },
  },

  fish: {
    nutrition: {
      en: 'Feed ornamental fish species-appropriate flakes or pellets once or twice daily—only what they finish within 1–2 minutes. Overfeeding rapidly spikes toxic ammonia and nitrites.',
      bn: 'অ্যাকোয়ারিয়ামের মাছকে দিনে ১–২ বার উপযোগী ফ্লেক বা পেলেট দিন—মাত্র ১–২ মিনিটে যতটুকু খেতে পারে। অতিরিক্ত খাবার দিলে পানিতে বিষাক্ত অ্যামোনিয়া দ্রুত বেড়ে যায়।',
      banglish: 'Aquarium mach-ke dine 1-2 bar matro 1-2 minute-e joto khay toto feed din. Beshi khabar dile panite toxic ammonia bere jay.',
    },
    housing: {
      en: 'Always cycle the aquarium filter before adding fish, treat Dhaka/municipal tap water with a water conditioner/dechlorinator, perform 20–30% weekly partial water changes (never 100% scrub), and avoid tiny unheated/unfiltered bowls.',
      bn: 'মাছ রাখার আগে অ্যাকোয়ারিয়ামের ফিল্টার সাইকেল সম্পন্ন করুন, ট্যাপের পানিতে অবশ্যই ডিক্লোরিনেটর ব্যবহার করুন, প্রতি সপ্তাহে ২০–৩০% পানি পরিবর্তন করুন (কখনোই ১০০% নয়) এবং ফিল্টারবিহীন ছোট বাটি এড়িয়ে চলুন।',
      banglish: 'Mach rakhar agey tank cycle korun, tap water-e dechlorinator din, shoptah-e 20-30% partial water change korun ebong filter chara choto bowl avoid korun.',
    },
    grooming: {
      en: 'Ornamental fish do not require physical grooming—healthy scales and fins depend entirely on clean, dechlorinated, cycled water parameters (0 ammonia, 0 nitrite, low nitrate) and stable temperature.',
      bn: 'মাছের আলাদা গ্রুমিং লাগে না—সুস্থ পাখনা ও আঁশের জন্য পরিষ্কার, ক্লোরিনমুক্ত, ফিল্টারকৃত পানি ও স্থিতিশীল তাপমাত্রাই মূল চাবিকাঠি।',
      banglish: 'Mach-er alada grooming lage na—clean, dechlorinated, filtered water parameters-i fish health-er mul kotha.',
    },
  },

  reptile: {
    nutrition: {
      en: 'Note on Bangladesh law: Under the Wildlife (Conservation and Security) Act, 2026 (Act No. 86 of 2026), native wild reptiles (turtles, tortoises, snakes, monitor lizards) are strictly protected and prohibited from keeping or trade. For legally verified non-native captive reptiles, consult an exotic-animal veterinarian for species-specific diet, UVB lighting, and thermal gradients.',
      bn: 'বাংলাদেশ আইন নোট: বন্যপ্রাণী সংরক্ষণ ও নিরাপত্তা আইন, ২০২৬ অনুযায়ী দেশীয় বন্য সরীসৃপ (কচ্ছপ, সাপ, গুইসাপ) পোষা বা কেনাবেচা সম্পূর্ণ নিষিদ্ধ। আইনগতভাবে অনুমোদিত ক্যাপটিভ সরীসৃপের খাবার ও UVB আলোর জন্য এক্সোটিক ভেটের পরামর্শ নিন।',
      banglish: 'Bangladesh Wildlife Act 2026 onujayi deshi bonno reptile (kocchop, sap, guishap) posha ba kenabecha nishiddho. Legal captive reptile-er diet o UVB light-er jonno exotic vet-er poramorsho nin.',
    },
  },

  farm_animal: {
    nutrition: {
      en: 'Domestic farm animals (goats, cattle, poultry, ducks) need clean drinking water, balanced species-specific forage/silage or grain rations, mineral blocks, dry ventilated shelter during Bangladesh monsoons, and regular Upazila Livestock Office (DLS) preventive vaccination schedules (e.g., PPR for goats, FMD/Anthrax for cattle).',
      bn: 'গবাদিপশু ও হাঁস-মুরগির (ছাগল, গরু, মুরগি, হাঁস) জন্য পরিষ্কার পানি, সুষম ঘাস/খড় ও দানাদার খাবার, মিনারেল ব্লক, বর্ষায় শুকনো বাতাসযুক্ত ঘর এবং উপজেলা প্রাণিসম্পদ অফিসের (DLS) মাধ্যমে নিয়মিত টিকা (ছাগলের PPR, গরুর ক্ষুরারোগ/অ্যানথ্রাক্স) নিশ্চিত করুন।',
      banglish: 'Chagol, goru, murgi, hash-er jonno porishkar pani, sushomo ghash/danadar khabar, borshay shukno shelter ebong Upazila Livestock Office (DLS) theke niyomito tika (PPR, FMD) nin.',
    },
    vaccination: {
      en: 'Contact your local Upazila Livestock Office (Department of Livestock Services — DLS) or a registered large-animal veterinarian for regional schedules covering PPR (goats), FMD, HS, BQ, Anthrax (cattle), and Ranikhet/Duck Plague (poultry).',
      bn: 'ছাগলের পিপিআর (PPR), গরুর ক্ষুরারোগ (FMD)/অ্যানথ্রাক্স এবং হাঁস-মুরগির রানীক্ষেত/ডাক প্লেগ টিকার জন্য স্থানীয় উপজেলা প্রাণিসম্পদ অফিসে (DLS) অথবা নিবন্ধিত ভেটের সাথে যোগাযোগ করুন।',
      banglish: 'Chagoler PPR, gorur FMD/Anthrax ar murgi/hasher Ranikhet/Duck Plague tikar jonno local Upazila Livestock Office (DLS) ba vet-er sathe jogajog korun.',
    },
  },

  general: {
    nutrition: {
      en: 'Always match nutrition to the specific animal species and life stage, provide constant clean drinking water, introduce diet changes gradually over 5–7 days, and keep human foods containing onions, garlic, chocolate, grapes, xylitol, and heavy spices completely out of reach.',
      bn: 'প্রতিটি প্রাণীর প্রজাতি ও বয়স অনুযায়ী সুষম খাবার দিন, সবসময় পরিষ্কার পানি রাখুন, খাবার পরিবর্তন ৫–৭ দিন ধরে ধীরে ধীরে করুন এবং পেঁয়াজ, রসুন, চকলেট, আঙুর ও মসলাযুক্ত খাবার থেকে দূরে রাখুন।',
      banglish: 'Proti pranir species o boyosh onujayi sushomo khabar din, sobshomoy porishkar pani rakhun, khabar dhire dhire change korun, ebong peyaj, roshun, chocolate, angur o moshla khabar dure rakhun.',
    },
    grooming: {
      en: 'Grooming varies widely by species: brush dogs and long-haired cats regularly, avoid wet baths for rabbits, never use human soaps or Dettol/Savlon on animals, and keep living spaces clean and dry.',
      bn: 'প্রজাতিভেদে গ্রুমিং ভিন্ন হয়: কুকুর ও লম্বা লোমের বিড়াল নিয়মিত ব্রাশ করুন, খরগোশকে পানিতে গোসল করাবেন না, মানুষের সাবান বা ডেটল/স্যাভলন ব্যবহার করবেন না এবং বাসস্থান পরিষ্কার ও শুকনো রাখুন।',
      banglish: 'Species onujayi grooming bhinno: kukur o lomba lomer biral brush korun, khorgoshke panite gosol koraben na, ebong kokhono Dettol/Savlon ba manusher shaban diben na.',
    },
    training: {
      en: 'Humane, reward-based positive reinforcement works across companion species—reward calm desired behaviors immediately, keep sessions short and consistent, and avoid punishment or fear-based methods.',
      bn: 'সব পোষা প্রাণীর ক্ষেত্রেই পুরস্কারভিত্তিক পজিটিভ রিইনফোর্সমেন্ট সবচেয়ে কার্যকর—ভালো আচরণে সাথে সাথে প্রশংসা বা নিরাপদ ট্রিট দিন এবং মারধর বা ভয় দেখানো পরিহার করুন।',
      banglish: 'Sob posha pranir jonnoi reward-based positive reinforcement shobcheye bhalo—bhalo achorone treat/ador din ebong shasti ba bhoy dekhano bad din.',
    },
    enrichment: {
      en: 'Daily species-appropriate enrichment—sniff walks and chews for dogs, vertical perches and wand play for cats, foraging toys for birds, and safe indoor tunnels for rabbits—reduces stress and promotes lifelong health.',
      bn: 'প্রজাতি অনুযায়ী দৈনিক মানসিক ও শারীরিক খেলাধুলা—কুকুরের হাঁটা ও চিউ টয়, বিড়ালের উঁচু পার্চ ও ওয়ান্ড খেলা, পাখির ফরেজিং খেলনা ও খরগোশের টানেল—প্রাণীর মানসিক চাপ কমায়।',
      banglish: 'Species onujayi daily enrichment—kukurer walk o chew toy, biraler perch o wand khela, pakhir foraging toy, khorgosher tunnel—pranir stress komay.',
    },
    vaccination: {
      en: 'Preventive vaccination schedules depend on species (core DHPPiL & Rabies for dogs; Tricat/FVRCP & Rabies for cats; DLS vaccines for farm animals; no routine vaccines for ornamental fish). Keep a digital vaccination log in KINNIPAW Animals and confirm due dates with a licensed veterinarian.',
      bn: 'প্রজাতি অনুযায়ী প্রতিরোধমূলক টিকার সূচি ভিন্ন (কুকুরের DHPPiL ও Rabies, বিড়ালের Tricat ও Rabies, গবাদিপশুর DLS টিকা)। KINNIPAW-এর Animals প্রোফাইলে টিকার তারিখ সংরক্ষণ করুন এবং নিবন্ধিত ভেটের সাথে নিশ্চিত করুন।',
      banglish: 'Species onujayi vaccine schedule alada (kukur-er DHPPiL & Rabies, biral-er Tricat & Rabies). KINNIPAW Animals profile-e record save korun ebong licensed vet-er theke due date confirm korun.',
    },
    parasites: {
      en: 'Humid weather in Bangladesh increases ticks, fleas, mites, and intestinal worms. Maintain clean bedding, check fur/skin weekly, and consult a licensed vet for species- and weight-safe parasite prevention.',
      bn: 'বাংলাদেশের আর্দ্র আবহাওয়ায় কৃমি, আঁটুলি ও উকুনের ঝুঁকি বেশি থাকে। বিছানা পরিষ্কার রাখুন, সপ্তাহে একবার লোম ও ত্বক পরীক্ষা করুন এবং ওজন ও প্রজাতি অনুযায়ী নিরাপদ প্রতিরোধের জন্য ভেটের পরামর্শ নিন।',
      banglish: 'Bangladesh-er humid weather-e krimi, tick o flea beshi hoy. Bedding porishkar rakhun ebong vet-er theke species o weight-safe prevention schedule nin.',
    },
    seasonal_bd: {
      en: 'During Bangladesh heatwaves, keep animals in shaded, ventilated spaces with multiple cool water bowls (especially during load-shedding) and avoid midday pavement walks. During monsoon, keep coats, paws, cages, and shelters dry to prevent fungal infections.',
      bn: 'বাংলাদেশের তীব্র গরমে ছায়াযুক্ত বাতাস চলাচলের জায়গায় একাধিক ঠান্ডা পানির বাটি রাখুন এবং দুপুরের রোদে বাইরে বের করবেন না। বর্ষায় লোম, পা ও খাঁচা শুকনো রাখুন যাতে ফাঙ্গাল সংক্রমণ না হয়।',
      banglish: 'Bangladesh-er gorome chaya o bhalo batashe multiple water bowl rakhun (load-shedding-e extra care nin), ar borshay lom, pa o shelter shukno rakhun.',
    },
    adoption_rescue: {
      en: 'Ethical adoption on KINNIPAW is strictly zero-commerce and complies with Bangladesh Wildlife Act 2026. Prepare a quiet decompression area, schedule a baseline veterinary checkup, and verify species-specific housing before bringing a rescued companion home.',
      bn: 'KINNIPAW-এ দত্তক সম্পূর্ণ বাণিজ্যমুক্ত এবং বন্যপ্রাণী আইন ২০২৬ মেনে পরিচালিত। নতুন উদ্ধারকৃত বা দত্তক নেওয়া প্রাণী বাসায় আনার আগে শান্ত জায়গা প্রস্তুত করুন এবং প্রাথমিক ভেট চেকআপ করান।',
      banglish: 'KINNIPAW-e adoption 100% zero-commerce ebong Wildlife Act 2026 compliant. Notun adopt ba rescue kora prani bashay anar agey shanto jayga ready korun ar vet checkup koran.',
    },
    general: {
      en: 'Consistent wellness starts with species-appropriate nutrition, clean fresh water, safe indoor/weather-protected housing, gentle daily enrichment, and regular preventive checkups with a licensed veterinarian. Select your companion species above or ask a specific question (diet, grooming, training, vaccines, Bangladesh summer/monsoon care, or adoption prep) for tailored guidance.',
      bn: 'সুস্থ প্রাণীর যত্নের মূল ভিত্তি হলো প্রজাতি অনুযায়ী সুষম খাবার, সবসময় পরিষ্কার পানি, নিরাপদ বাসস্থান, দৈনিক খেলাধুলা এবং নিবন্ধিত ভেটেরিনারি ডাক্তারের নিয়মিত চেকআপ। সুনির্দিষ্ট পরামর্শের জন্য ওপরে প্রজাতি নির্বাচন করুন অথবা খাবার, গোসল, ট্রেনিং, টিকা বা গরমের যত্ন নিয়ে প্রশ্ন করুন।',
      banglish: 'Shustho pranir jotner mul kotha holo species onujayi khabar, fresh pani, safe bashasthan, daily enrichment ebong licensed vet checkup. Specific poramorsher jonno upore species select korun ba khabar, gosol, training, tika ba goromer jotno niye proshno korun.',
    },
  },
};

export function lookupCareKnowledge(
  species: SupportedSpecies,
  topics: CareTopic[],
  lang: DetectedLanguage
): string {
  const speciesMap = SPECIES_KNOWLEDGE[species] ?? {};
  const generalMap = SPECIES_KNOWLEDGE.general;

  const paragraphs: string[] = [];
  for (const topic of topics) {
    const entry = speciesMap[topic] ?? generalMap[topic] ?? generalMap.general;
    if (entry) {
      paragraphs.push(entry[lang]);
    }
  }

  if (paragraphs.length === 0) {
    const fallback = generalMap.general;
    return fallback ? fallback[lang] : '';
  }

  return paragraphs.join('\n\n');
}
