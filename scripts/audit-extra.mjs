import fs from 'fs';
import path from 'path';
import { detectNghiaPos, escapeRegExp } from './validate-content.mjs';

const ROOT = process.cwd();

// Read-only data loads
const currentDb = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/data/vocabDatabase.json'), 'utf8'));
const postPhase3Db = fs.existsSync(path.join(ROOT, 'backup/post-phase3-vocabDatabase-4984.json'))
  ? JSON.parse(fs.readFileSync(path.join(ROOT, 'backup/post-phase3-vocabDatabase-4984.json'), 'utf8'))
  : [];
const phase6Db = fs.existsSync(path.join(ROOT, 'backup/phase6-rejected-vocabDatabase-5000.json'))
  ? JSON.parse(fs.readFileSync(path.join(ROOT, 'backup/phase6-rejected-vocabDatabase-5000.json'), 'utf8'))
  : [];
const preR4Db = fs.existsSync(path.join(ROOT, 'backup/pre-r4/vocabDatabase.json'))
  ? JSON.parse(fs.readFileSync(path.join(ROOT, 'backup/pre-r4/vocabDatabase.json'), 'utf8'))
  : [];
const preSyncExtDb = fs.existsSync(path.join(ROOT, 'backup/pre-sync-external/vocabDatabase.json'))
  ? JSON.parse(fs.readFileSync(path.join(ROOT, 'backup/pre-sync-external/vocabDatabase.json'), 'utf8'))
  : [];
const preSanitizeRaw = fs.existsSync(path.join(ROOT, 'backups/pre_sanitization_backup_2026-11-08T15-28-59-174Z.json'))
  ? JSON.parse(fs.readFileSync(path.join(ROOT, 'backups/pre_sanitization_backup_2026-11-08T15-28-59-174Z.json'), 'utf8'))
  : null;
const preSanitizeDb = preSanitizeRaw?.files?.['src/data/vocabDatabase.json']?.content || [];

// ============================================================================
// 1. "GHI NHỚ NHANH" (detailedNote) TEMPLATE DETECTION
// ============================================================================
const TOPIC_NAMES = [
  'Society & Urban', 'Technology, AI & Digital Culture', 'Gen Z, Social Media & Relationships',
  'Mental Health & Lifestyle', 'Work, Career & Hustle Economy', 'Digital, AI & Creator Economy',
  'Environment', 'Education', 'Technology', 'Health', 'Work', 'Economy', 'Society', 'Culture',
  'Science', 'Government', 'Media', 'Crime', 'Law', 'Transport', 'Urbanization', 'Globalization',
  'Academic', 'General', 'Business', 'Psychology', 'Lifestyle', 'Art', 'Sports', 'History'
];
const TOPIC_RX = new RegExp(`(${TOPIC_NAMES.map(escapeRegExp).join('|')})`, 'gi');

function normalizeNoteToSkeleton(noteRaw, word, topic) {
  if (!noteRaw || !String(noteRaw).trim()) return '';
  let s = String(noteRaw).trim();
  const w = String(word || '').trim();
  const t = String(topic || '').trim();
  if (w.length >= 2) {
    s = s.replace(new RegExp(`\\b${escapeRegExp(w)}\\b`, 'gi'), '{W}');
  }
  if (t.length >= 2) {
    s = s.replace(new RegExp(escapeRegExp(t), 'gi'), '{T}');
  }
  s = s.replace(TOPIC_RX, '{T}');
  s = s.replace(/\bCEFR\s+(A1|A2|B1|B2|C1|C2)\b/gi, 'CEFR {LVL}');
  s = s.replace(/\bchuẩn\s+(A1|A2|B1|B2|C1|C2)\b/gi, 'chuẩn {LVL}');
  return s;
}

const noteGroups = new Map();
let emptyNoteCount = 0;

for (const r of currentDb) {
  const note = String(r.detailedNote || '').trim();
  if (!note) {
    emptyNoteCount++;
    continue;
  }
  const skel = normalizeNoteToSkeleton(note, r.word, r.topic);
  if (!noteGroups.has(skel)) {
    noteGroups.set(skel, []);
  }
  noteGroups.get(skel).push(r);
}

const templateNoteClusters = [];
const uniqueSpecificNotes = [];

for (const [skel, records] of noteGroups.entries()) {
  if (records.length >= 3) {
    let originScript = 'Unknown';
    if (skel.includes('giúp nâng cấp diễn đạt chuẩn')) {
      originScript = 'scripts/sync-external-vocab.mjs (dòng 463 — fallback khi detailedNote trống trên toàn DB)';
    } else if (skel.includes('Thuật ngữ học thuật chuẩn CEFR')) {
      originScript = 'scripts/sync-external-vocab.mjs (dòng 152 — sinh cho 213 thẻ mới từ all_clean_vocab_combined.json)';
    } else if (skel.includes('Từ vựng học thuật trọng tâm chủ đề')) {
      originScript = 'scripts/sync-external-vocab.mjs (dòng 134 — gán cho từ có sẵn trong DB khớp với all_clean_vocab_combined.json)';
    } else if (skel.includes('[Ngữ cảnh MXH: IG/TikTok/Threads]')) {
      originScript = 'scripts/3-expand-to-5000-modern-lexicon.ts & data/_pending_new_words.json';
    } else if (skel.includes('Từ vựng hữu ích cho IELTS')) {
      originScript = 'scripts/generateFullVocabBank.js (dòng 41)';
    }
    templateNoteClusters.push({
      skeleton: skel,
      count: records.length,
      originScript,
      sampleWords: records.slice(0, 8).map((x) => `${x.word} (${x.id})`)
    });
  } else {
    for (const r of records) {
      uniqueSpecificNotes.push({
        id: r.id,
        word: r.word,
        pos: r.pos,
        level: r.level,
        detailedNote: r.detailedNote
      });
    }
  }
}

templateNoteClusters.sort((a, b) => b.count - a.count);
const totalTemplateNoteWords = templateNoteClusters.reduce((acc, c) => acc + c.count, 0);

// Also break down uniqueSpecificNotes into truly word-specific vs modern_lex MXH notes
const nonMxhSpecificNotes = uniqueSpecificNotes.filter(
  (x) => !x.detailedNote.includes('[Ngữ cảnh MXH: IG/TikTok/Threads]')
);
const mxhSpecificNotes = uniqueSpecificNotes.filter((x) =>
  x.detailedNote.includes('[Ngữ cảnh MXH: IG/TikTok/Threads]')
);

// ============================================================================
// 3a. COLLOCATION_FRAME DETECTOR
// ============================================================================
// Detect collocations matching "<adj/adv> + {W} + <prep> + <context>" or >= 5 English words
const PREP_CTX_RX = /\b(in|within|across|during|among|inside|throughout|under)\s+[a-z]+\s+[a-z]+/i;
const collExactSkelMap = new Map();
const collStructSkelMap = new Map();
const collPrepositionTailMap = new Map();
const collocationFrameRecords = [];

for (const r of currentDb) {
  const w = String(r.word || '').trim();
  const colls = Array.isArray(r.collocations) ? r.collocations : [];
  let matchedInRec = false;
  const matchedColls = [];

  for (const c of colls) {
    const cEn = String(c).replace(/\s*\([^()]*(?:\([^()]*\)[^()]*)*\)\s*$/, '').trim();
    const words = cEn.split(/\s+/).filter(Boolean);
    const exactSkel = w
      ? cEn.replace(new RegExp(`\\b${escapeRegExp(w)}\\b`, 'gi'), '{W}')
      : cEn;

    if (!collExactSkelMap.has(exactSkel)) collExactSkelMap.set(exactSkel, []);
    collExactSkelMap.get(exactSkel).push({ id: r.id, word: r.word, raw: c });

    // Check if matches sync-external-vocab.mjs 3B pattern: <MOD> {W} <PREP_CTX>
    const tailMatch = exactSkel.match(/^([a-z-]+)\s+\{W\}\s+((?:in|within|across|during|among|inside|throughout|under)\s+.+)$/i);
    if (tailMatch) {
      const modSkel = `${tailMatch[1].toLowerCase()} {W} {PREP_CTX}`;
      const tailSkel = `{MOD} {W} ${tailMatch[2].toLowerCase()}`;
      if (!collStructSkelMap.has(modSkel)) collStructSkelMap.set(modSkel, []);
      collStructSkelMap.get(modSkel).push({ id: r.id, word: r.word, raw: c });
      if (!collPrepositionTailMap.has(tailSkel)) collPrepositionTailMap.set(tailSkel, []);
      collPrepositionTailMap.get(tailSkel).push({ id: r.id, word: r.word, raw: c });
    }

    if (words.length >= 5 || PREP_CTX_RX.test(cEn)) {
      matchedInRec = true;
      matchedColls.push(c);
    }
  }

  if (matchedInRec) {
    collocationFrameRecords.push({
      id: r.id,
      word: r.word,
      pos: r.pos,
      matchedCollocations: matchedColls
    });
  }
}

const top30ExactCollFrames = Array.from(collExactSkelMap.entries())
  .map(([frame, list]) => ({ frame, count: list.length, samples: list.slice(0, 3) }))
  .sort((a, b) => b.count - a.count)
  .slice(0, 30);

const top30StructCollFrames = Array.from(collPrepositionTailMap.entries())
  .map(([frame, list]) => ({ frame, count: list.length, samples: list.slice(0, 3) }))
  .sort((a, b) => b.count - a.count)
  .slice(0, 30);

// ============================================================================
// 3b. EXAMPLE_SKELETON DETECTOR
// ============================================================================
const exExactSkelMap = new Map();
const exPredicateSkelMap = new Map();
const combinatoricExampleRecords = [];

// Detect sentences built by ACADEMIC_SUBJECTS + ACADEMIC_CLAUSES in sync-external-vocab.mjs
const COMBINATORIC_CLAUSE_RX = /\b(published new empirical findings regarding|debated the practical implications of|highlighted the structural relevance of|scrutinized every subtle nuance of|recognized the pivotal role of|investigated how local communities perceive|clarified the conceptual boundaries of|synthesized historical evidence concerning|presented compelling arguments about|traced the gradual evolution of|measured the socioeconomic ripple effects of|evaluated the long-term sustainability of|uncovered previously overlooked aspects of|formulated rigorous guidelines governing|compared cross-national variations in|emphasized the ethical dimensions of|verified the statistical significance of|mapped the spatial distribution of|questioned conventional assumptions surrounding|demonstrated how regulatory frameworks shape|identified strong correlations involving|addressed stakeholder concerns regarding|outlined pragmatic solutions for managing|compiled exhaustive documentation on|analyzed the institutional mechanisms behind|assessed the ecological footprint associated with|explored the psychological underpinnings of|reconciled conflicting interpretations of|quantified the fiscal impact of|forecasted future trajectories concerning|validated novel diagnostic criteria for|illuminated the cultural significance of|strengthened oversight protocols covering|advocated evidence-based reforms targeting|pinpointed the primary catalysts driving|chronicled the historical transformation of|refined theoretical models explaining|monitored seasonal fluctuations involving|established clear benchmarks for evaluating|examined how digital platforms influence|reviewed archival correspondence mentioning|calculated the resource efficiency of|interpreted complex field data regarding|proposed innovative frameworks incorporating|conducted systematic surveys concerning|documented the tangible benefits of|appraised the strategic viability of|contextualized the rapid emergence of|investigated the underlying causes of|articulated a coherent vision for|observed distinct behavioral patterns around|cataloged regional manifestations of|assessed how macroeconomic shocks affect|highlighted the pedagogical value of|confirmed the durability and relevance of|synthesized diverse scholarly viewpoints on|charted the institutional trajectory of|examined the legal ramifications of|underscored the urgent necessity of|evaluated how fiscal incentives alter|dissected the rhetorical strategies behind|verified the empirical accuracy of|illuminated the historical roots of|detailed the operational challenges surrounding|reassessed the long-standing significance of|demonstrated the transformative potential of|analyzed how supply bottlenecks constrain|explored the intricate interplay involving|consolidated international standards governing|identified promising avenues for integrating|examined how demographic aging reshapes|documented notable improvements regarding|clarified the statutory obligations tied to|measured the acoustic properties associated with|investigated how microclimatic shifts impact|evaluated the comparative effectiveness of|highlighted the socioeconomic determinants of|traced the cross-cultural diffusion of|formulated comprehensive safeguards addressing|verified the structural integrity associated with)\b/i;

for (const r of currentDb) {
  const en = String(r.exampleEn || '').trim();
  if (!en) continue;
  const w = String(r.word || '').trim();
  const exactSkel = w
    ? en.replace(new RegExp(`\\b${escapeRegExp(w)}\\b`, 'gi'), '{W}')
    : en;

  if (!exExactSkelMap.has(exactSkel)) exExactSkelMap.set(exactSkel, []);
  exExactSkelMap.get(exactSkel).push({ id: r.id, word: r.word, exampleEn: en, exampleVi: r.exampleVi });

  const mClause = exactSkel.match(COMBINATORIC_CLAUSE_RX);
  if (mClause) {
    const idx = exactSkel.toLowerCase().indexOf(mClause[1].toLowerCase());
    const predSkel = `{SUBJECT} ` + exactSkel.slice(idx);
    if (!exPredicateSkelMap.has(predSkel)) exPredicateSkelMap.set(predSkel, []);
    exPredicateSkelMap.get(predSkel).push({ id: r.id, word: r.word, exampleEn: en, exampleVi: r.exampleVi });
    combinatoricExampleRecords.push({
      id: r.id,
      word: r.word,
      pos: r.pos,
      exampleEn: en,
      exampleVi: r.exampleVi
    });
  }
}

const top30ExactExSkeletons = Array.from(exExactSkelMap.entries())
  .map(([skel, list]) => ({ skeleton: skel, count: list.length, samples: list.slice(0, 2) }))
  .sort((a, b) => b.count - a.count)
  .slice(0, 30);

const top30PredicateExSkeletons = Array.from(exPredicateSkelMap.entries())
  .map(([skel, list]) => ({ skeleton: skel, count: list.length, samples: list.slice(0, 2) }))
  .sort((a, b) => b.count - a.count)
  .slice(0, 30);

// ============================================================================
// 3c. IPA_FAKE DETECTOR
// ============================================================================
const SPECIAL_IPA_CHARS = /[ɪiːʊuːeəɜːɔːæʌɑːɒʃʒθðŋˈˌ.]/;
const ipaFakeRecords = [];

for (const r of currentDb) {
  const ipa = String(r.ipa || '').trim();
  const w = String(r.word || '').trim().toLowerCase();
  const stripped = ipa.replace(/^\/+|\/+$/g, '').trim();
  const strippedNoDots = stripped.replace(/[.ˈˌ\s-]/g, '').toLowerCase();
  const wNoSpaces = w.replace(/[\s-]/g, '').toLowerCase();

  const reasons = [];
  if (!ipa) {
    reasons.push('MISSING_IPA');
  } else {
    if (stripped.toLowerCase() === w) {
      reasons.push('IDENTICAL_TO_HEADWORD');
    } else if (strippedNoDots === wNoSpaces && !SPECIAL_IPA_CHARS.test( stripped.replace(/\./g, '') )) {
      reasons.push('ORTHOGRAPHIC_ONLY_NO_IPA_SYMBOLS');
    }
    if (w.length >= 6 && !/[ˈˌ']/.test(stripped) && !SPECIAL_IPA_CHARS.test(stripped)) {
      reasons.push('NO_STRESS_AND_NO_PHONETIC_CHARS');
    }
    if (/c|q|x|y/i.test(stripped) && !/tʃ/.test(stripped)) {
      reasons.push('CONTAINS_NON_IPA_LATIN_CHARS_(c/q/x/y)');
    }
  }

  if (reasons.length > 0) {
    ipaFakeRecords.push({
      id: r.id,
      word: r.word,
      ipa: r.ipa,
      reasons
    });
  }
}

// ============================================================================
// 3d. CEFR_SANITY DETECTOR (Basic A1-A2 words assigned B2-C2)
// ============================================================================
const BASIC_A1_A2_WORDS = new Set([
  'able', 'about', 'above', 'Across', 'act', 'add', 'afraid', 'after', 'again', 'against', 'age', 'ago',
  'agree', 'air', 'all', 'allow', 'almost', 'alone', 'along', 'already', 'also', 'always', 'among', ' angry',
  'animal', 'another', 'answer', 'ant', 'any', 'anyone', 'anything', 'apple', 'area', 'arm', 'around', 'arrive',
  'art', 'ask', 'asleep', 'at', 'attack', 'aunt', 'autumn', 'awake', 'away', 'baby', 'back', 'bad', 'bag',
  'bake', 'ball', 'banana', 'band', 'bank', 'bar', 'barrel', 'base', 'basket', 'bath', 'beach', 'bean', 'bear',
  'beat', 'beautiful', 'because', 'become', 'bed', 'bedroom', 'bee', 'beef', 'beer', 'before', 'begin', 'behind',
  'believe', 'bell', 'belong', 'below', 'belt', 'bench', 'beside', 'best', 'better', 'between', 'bicycle', 'big',
  'bike', 'bill', 'bird', 'birth', 'birthday', 'biscuit', 'bit', 'bite', 'black', 'blanket', 'blood', 'blow',
  'blue', 'board', 'boat', 'body', 'boil', 'bone', 'book', 'boot', 'border', 'unborn', 'borrow', 'boss', 'both',
  'bottle', 'bottom', 'bowl', 'box', 'boy', 'brain', 'branch', 'brave', 'bread', 'break', 'breakfast', 'breath',
  'breathe', 'bridge', 'bright', 'bring', 'brother', 'brown', 'brush', 'bucket', 'build', 'building', 'burn',
  'bus', 'bush', 'business', 'busy', 'but', 'butter', 'button', 'buy', 'by', 'cab', 'cabbage', 'cafe', 'cafeteria',
  'cage', 'cake', 'call', 'calm', 'camel', 'camera', 'camp', 'can', 'canal', 'canary', 'candle', 'candy', 'cap',
  'capital', 'captain', 'car', 'card', 'care', 'careful', 'careless', 'carpet', 'carrot', 'carry', 'cart', 'case',
  'cash', 'castle', 'cat', 'catch', 'cattle', 'cave', 'ceiling', 'cell', 'cent', 'center', 'centre', 'century',
  'certain', 'chain', 'chair', 'chalk', 'chance', 'change', 'cheap', 'cheese', 'chef', 'chest', 'chicken', 'chief',
  'child', 'chimney', 'chin', 'chocolate', 'choice', 'choose', 'chore', 'church', 'cigarette', 'cinema', 'circle',
  'city', 'class', 'classroom', 'clean', 'clear', 'clever', 'cliff', 'climb', 'clock', 'close', 'cloth', 'clothes',
  'cloud', 'club', 'coach', 'coal', 'coast', 'coat', 'coffee', 'coin', 'cold', 'collar', 'collect', 'college',
  'color', 'colour', 'comb', 'come', 'comfort', 'comfortable', 'common', 'company', 'compare', 'compass', 'complete',
  'computer', 'concert', 'cook', 'cookie', 'cool', 'copper', 'copy', 'corn', 'corner', 'correct', 'cost', 'cotton',
  'cough', 'could', 'count', 'country', 'couple', 'courage', 'course', 'court', 'cousin', 'cover', 'cow', 'crab',
  'crack', 'crash', 'cream', 'create', 'cross', 'crowd', 'crown', 'cruel', 'cry', 'cup', 'cupboard', 'cure',
  'curtain', 'curve', 'cushion', 'custom', 'cut', 'dad', 'daily', 'damage', 'dance', 'danger', 'dangerous', 'dare',
  'dark', 'date', 'daughter', 'day', 'dead', 'deaf', 'deal', 'dear', 'death', 'decide', 'deep', 'deer', 'degree',
  'dentist', 'depend', 'Camping', 'desk', 'destroy', 'detail', 'develop', 'devil', 'diamond', 'diary', 'dictionary',
  'die', 'diet', 'differ', 'different', 'difficult', 'dig', 'dinner', 'direct', 'direction', 'dirt', 'dirty',
  'discover', 'dish', 'divide', 'do', 'doctor', 'dog', 'doll', 'dollar', 'donkey', 'door', 'double', 'doubt',
  'down', 'draw', 'drawer', 'dream', 'dress', 'drink', 'drive', 'driver', 'drop', 'drum', 'dry', 'duck', 'dull',
  'during', 'dust', 'duty', 'each', 'ear', 'early', 'earn', 'earth', 'east', 'easy', 'eat', 'edge', 'egg',
  'eight', 'either', 'elder', 'electric', 'elephant', 'eleven', 'else', 'empty', 'end', 'enemy', 'energy', 'engine',
  'engineer', 'enjoy', 'enough', 'enter', 'envelope', 'equal', 'escape', 'even', 'evening', 'event', 'ever', 'every',
  'everybody', 'everyone', 'everything', 'everywhere', 'exact', 'exam', 'example', 'excellent', 'except', 'excite',
  'exciting', 'excuse', 'exercise', 'exist', 'expect', 'expensive', 'experience', 'explain', 'eye', 'face', 'fact',
  'factory', 'fail', 'fair', 'fall', 'false', 'family', 'famous', 'fan', 'far', 'farm', 'farmer', 'fast', 'fat',
  'father', 'fault', 'fear', 'feather', 'feed', 'feel', 'feeling', 'fence', 'fever', 'few', 'field', 'fierce',
  'fifteen', 'fifth', 'fifty', 'fight', 'figure', 'fill', 'film', 'final', 'find', 'fine', 'finger', 'finish',
  'fir', 'fire', 'firm', 'first', 'fish', 'fit', 'five', 'fix', 'flag', 'flame', 'flat', 'float', 'flood',
  'floor', 'flour', 'flower', 'fly', 'fog', 'fold', 'follow', 'food', 'fool', 'foot', 'football', 'for', 'force',
  'forest', 'forget', 'forgive', 'fork', 'form', 'forty', 'forward', 'four', 'fourth', 'fox', 'frame', 'free',
  'freeze', 'fresh', 'friend', 'friendly', 'frighten', 'frog', 'from', 'front', 'fruit', 'fry', 'full', 'fun',
  'funny', 'fur', 'furniture', 'further', 'future', 'gain', 'game', 'garage', 'garden', 'garlic', 'gas', 'gate',
  'gather', 'general', 'gentle', 'gentleman', 'get', 'gift', 'girl', 'give', 'glad', 'glass', 'glove', 'glue',
  'go', 'goal', 'goat', 'god', 'gold', 'golden', 'good', 'goodbye', 'goose', 'govern', 'grade', 'grain', 'gram',
  'grand', 'grandfather', 'grandmother', 'grass', 'grave', 'gray', 'great', 'green', 'grey', 'ground', 'group',
  'grow', 'guard', 'guess', 'guest', 'guide', 'gun', 'habit', 'hair', 'half', 'hall', 'hallway', 'ham', 'hammer',
  'hand', 'handkerchief', 'handle', 'handsome', 'hang', 'happen', 'happy', 'hard', 'hardly', 'harm', 'hat', 'hate',
  'have', 'he', 'head', 'headache', 'health', 'healthy', 'hear', 'heart', 'heat', 'heaven', 'heavy', 'heel',
  'height', 'hello', 'help', 'hen', 'her', 'herb', 'here', 'hero', 'hers', 'herself', 'hide', 'high', 'hill',
  'him', 'himself', 'hire', 'his', 'history', 'hit', 'hobby', 'hold', 'hole', 'holiday', 'hollow', 'holy',
  'home', 'homework', 'honest', 'honey', 'hook', 'hope', 'horn', 'horse', 'hospital', 'host', 'hot', 'hotel',
  'hour', 'house', 'how', 'however', 'huge', 'human', 'hundred', 'hungry', 'hunt', 'hurry', 'hurt', 'husband',
  'hut', 'ice', 'idea', 'if', 'ill', 'illness', 'important', 'impossible', 'in', 'inch', 'include', 'increase',
  'indeed', 'indoor', 'industry', 'inform', 'ink', 'inn', 'insect', 'inside', 'instead', 'instrument', 'interest',
  'interesting', 'into', 'introduce', 'invent', 'invite', 'iron', 'island', 'it', 'its', 'itself', 'jacket',
  'jam', 'jar', 'jaw', 'jazz', 'jealous', 'jeans', 'jelly', 'jet', 'jewel', 'job', 'join', 'joke', 'journey',
  'joy', 'judge', 'juice', 'jump', 'June', 'jungle', 'just', 'keep', 'kettle', 'key', 'kick', 'kid', 'kill',
  'kilo', 'kilometer', 'kind', 'king', 'kiss', 'kitchen', 'kite', 'knee', 'knife', 'knock', 'knot', 'know',
  'knowledge', 'lab', 'label', 'lace', 'ladder', 'lady', 'lake', 'lamb', 'lamp', 'land', 'language', 'large',
  'last', 'late', 'lately', 'later', 'laugh', 'law', 'lawyer', 'lay', 'lazy', 'lead', 'leader', 'leaf', 'lean',
  'learn', 'least', 'leather', 'leave', 'left', 'leg', 'lemon', 'lend', 'length', 'less', 'lesson', 'let',
  'letter', 'level', 'library', 'lid', 'lie', 'life', 'lift', 'light', 'like', 'likely', 'limit', 'line', 'lion',
  'lip', 'liquid', 'list', 'listen', 'little', 'live', 'lively', 'liver', 'load', 'loaf', 'loan', 'local', 'lock',
  'lonely', 'long', 'look', 'loose', 'lord', 'lorry', 'lose', 'loss', 'lot', 'loud', 'love', 'lovely', 'low',
  'lower', 'luck', 'lucky', 'luggage', 'lunch', 'lung', 'machine', 'mad', 'magazine', 'magic', 'mail', 'main',
  'make', 'male', 'man', 'manage', 'manager', 'many', 'map', 'march', 'mark', 'market', 'marry', 'master', 'mat',
  'match', 'material', 'matter', 'may', 'maybe', 'meal', 'mean', 'meaning', 'measure', 'meat', 'medicine', 'meet',
  'meeting', 'melt', 'member', 'memory', 'mend', 'mention', 'menu', 'merry', 'C1', 'mess', 'message', 'metal',
  'meter', 'method', 'middle', 'midnight', 'might', 'mile', 'milk', 'mill', 'million', 'mind', 'mine', 'mineral',
  'minister', 'minute', 'mirror', 'miss', 'mist', 'mistake', 'mix', 'model', 'modern', 'moment', 'money', 'monkey',
  'month', 'moon', 'more', 'morning', 'most', 'mother', 'motor', 'mountain', 'mouse', 'mouth', 'move', 'movie',
  'much', 'mud', 'multiply', 'murder', 'music', 'must', 'my', 'myself', 'nail', 'name', 'napkin', 'narrow',
  'nation', 'national', 'natural', 'nature', 'near', 'nearly', 'neat', 'necessary', 'neck', 'need', 'needle',
  'neighbor', 'neighbour', 'neither', 'nephew', 'nest', 'net', 'network', 'never', 'new', 'news', 'newspaper',
  'next', 'nice', 'niece', 'night', 'nine', 'nineteen', 'ninety', 'no', 'nobody', 'nod', 'noise', 'noisy', 'none',
  'noon', 'nor', 'north', 'nose', 'not', 'note', 'notebook', 'nothing', 'notice', 'noun', 'now', 'nowhere',
  'number', 'nurse', 'nut', 'oak', 'obey', 'object', 'ocean', 'of', 'off', 'offer', 'office', 'officer', 'often',
  'oil', 'old', 'on', 'once', 'one', 'onion', 'only', 'onto', 'open', 'operate', 'opinion', 'opposite', 'or',
  'orange', 'order', 'ordinary', 'organ', 'other', 'otherwise', 'ought', 'our', 'ours', 'ourselves', 'out',
  'outside', 'oven', 'over', 'overcome', 'owe', 'own', 'owner', 'ox', 'pack', 'package', 'page', 'pain', 'paint',
  'painter', 'painting', 'pair', 'palace', 'pale', 'pan', 'paper', 'parent', 'park', 'part', 'particular', 'partner',
  'party', 'pass', 'passage', 'passenger', 'past', 'paste', 'path', 'patient', 'pattern', 'pause', 'pay', 'peace',
  'peaceful', 'peach', 'pear', 'peas', 'pen', 'pencil', 'penny', 'people', 'pepper', 'per', 'perfect', 'perform',
  'perhaps', 'period', 'person', 'personal', 'pet', 'petrol', 'photo', 'photograph', 'piano', 'pick', 'picnic',
  'picture', 'pie', 'piece', 'pig', 'pigeon', 'pile', 'pill', 'pillow', 'pilot', 'pin', 'pineapple', 'pink',
  'pipe', 'pity', 'place', 'plain', 'plan', 'plane', 'plant', 'plastic', 'plate', 'platform', 'play', 'player',
  'playground', 'pleasant', 'please', 'pleased', 'pleasure', 'plenty', 'plough', 'plug', 'pocket', 'poem', 'poet',
  'poetry', 'point', 'poison', 'police', 'policeman', 'polite', 'pond', 'pool', 'poor', 'popular', 'population',
  'pork', 'port', 'position', 'possible', 'post', 'pot', 'potato', 'pour', 'powder', 'power', 'powerful', 'practice',
  'practise', 'praise', 'pray', 'prepare', 'present', 'president', 'press', 'pretty', 'prevent', 'price', 'pride',
  'priest', 'prince', 'princess', 'print', 'prison', 'prisoner', 'private', 'prize', 'probable', 'problem', 'produce',
  'product', 'program', 'programme', 'progress', 'promise', 'pronounce', 'proof', 'proper', 'property', 'protect',
  'proud', 'prove', 'provide', 'public', 'pull', 'pump', 'punish', 'pupil', 'puppy', 'pure', 'purple', 'purpose',
  'push', 'put', 'puzzle', 'quality', 'quantity', 'quarter', 'queen', 'question', 'quick', 'quiet', 'quite',
  'rabbit', 'race', 'radio', 'rag', 'rail', 'railway', 'rain', 'rainy', 'raise', 'range', 'rank', 'rapid', 'rare',
  'rat', 'rate', 'rather', 'raw', 'ray', 'reach', 'read', 'ready', 'real', 'realize', 'really', 'reason', 'receive',
  'recent', 'recognize', 'record', 'red', 'reduce', 'refuse', 'regard', 'regret', 'regular', 'relation', 'relative',
  'relax', 'relief', 'relieved', 'religion', 'remain', 'remember', 'remind', 'remove', 'rent', 'repair', 'repeat',
  'reply', 'report', 'represent', 'request', 'rescue', 'respect', 'rest', 'restaurant', 'result', 'return', 'review',
  'rice', 'rich', 'rid', 'ride', 'right', 'ring', 'rinse', 'ripe', 'rise', 'risk', 'river', 'road', 'roar',
  'roast', 'rob', 'rock', 'rod', 'roll', 'roof', 'room', 'root', 'rope', 'rose', 'rough', 'round', 'row', 'royal',
  'rub', 'rubber', 'rude', 'rug', 'ruin', 'rule', 'ruler', 'run', 'rush', 'sad', 'saddle', 'safe', 'safety',
  'sail', 'sailor', 'salad', 'salary', 'sale', 'salt', 'same', 'sand', 'sandwich', 'satisfy', 'save', 'saw',
  'say', 'scale', 'scarce', 'scare', 'scatter', 'scene', 'scenery', 'school', 'science', 'scissors', 'scold',
  'score', 'scratch', 'scream', 'screen', 'screw', 'sea', 'search', 'season', 'seat', 'second', 'secret', 'secretary',
  'see', 'seed', 'seek', 'seem', 'seize', 'seldom', 'select', 'self', 'selfish', 'sell', 'send', 'sense', 'sensitive',
  'sentence', 'separate', 'serious', 'servant', 'serve', 'service', 'set', 'settle', 'seven', 'seventeen', 'seventy',
  'several', 'severe', 'C2', 'sew', 'shade', 'shadow', 'shake', 'shall', 'shallow', 'shame', 'shape', 'share',
  'sharp', 'shave', 'she', 'sheep', 'sheet', 'shelf', 'shell', 'shelter', 'shine', 'ship', 'shirt', 'shock',
  'shoe', 'shoot', 'shop', 'shore', 'short', 'shot', 'should', 'shoulder', 'shout', 'show', 'shower', 'shut',
  'shy', 'sick', 'side', 'sight', 'sign', 'signal', 'silent', 'silk', 'silly', 'silver', 'similar', 'simple',
  'since', 'sing', 'single', 'sink', 'sir', 'sister', 'sit', 'situation', 'six', 'sixteen', 'sixty', 'size',
  'skate', 'skill', 'skin', 'skirt', 'sky', 'slave', 'sleep', 'sleeve', 'slide', 'slight', 'slim', 'slip', 'slope',
  'slow', 'small', 'smell', 'smile', 'smoke', 'smooth', 'snail', 'snake', 'snow', 'so', 'soap', 'social', 'society',
  'sock', 'soft', 'soil', 'soldier', 'solid', 'solve', 'some', 'somebody', 'someone', 'something', 'sometimes',
  'somewhere', 'son', 'song', 'soon', 'sore', 'sorry', 'sort', 'soul', 'sound', 'soup', 'sour', 'south', 'space',
  'spade', 'spare', 'speak', 'special', 'speech', 'speed', 'spell', 'spend', 'spill', 'spin', 'spirit', 'spit',
  'spite', 'split', 'spoil', 'spoon', 'sport', 'spot', 'spread', 'spring', 'square', 'stage', 'stair', 'stamp',
  'stand', 'standard', 'star', 'stare', 'start', 'state', 'station', 'stay', 'steady', 'steal', 'steam', 'steel',
  'steep', 'steer', 'stem', 'step', 'stick', 'stiff', 'still', 'sting', 'stir', 'stock', 'stomach', 'stone',
  'stop', 'store', 'storm', 'story', 'stove', 'straight', 'strange', 'stranger', 'straw', 'stream', 'street',
  'strength', 'stretch', 'strict', 'strike', 'string', 'strip', 'strong', 'struggle', 'student', 'study', 'stupid',
  'style', 'subject', 'substance', 'succeed', 'success', 'such', 'suck', 'sudden', 'suffer', 'sugar', 'suggest',
  'suit', 'summer', 'sun', 'sunny', 'supper', 'supply', 'support', 'suppose', 'sure', 'surface', 'surprise',
  'surround', 'swallow', 'swan', 'swear', 'sweat', 'sweep', 'sweet', 'swell', 'swim', 'swing', 'sword', 'table',
  'tail', 'take', 'talk', 'tall', 'hame', 'tank', 'tap', 'tape', 'task', 'taste', 'tax', 'taxi', 'tea', 'teach',
  'teacher', 'team', 'tear', 'teeth', 'telephone', 'television', 'tell', 'temper', 'temperature', 'ten', 'tend',
  'tent', 'term', 'terrible', 'test', 'than', 'thank', 'that', 'the', 'theater', 'theatre', 'their', 'theirs',
  'them', 'themselves', 'then', 'there', 'therefore', 'these', 'they', 'thick', 'thief', 'thin', 'thing', 'think',
  'third', 'thirsty', 'thirteen', 'thirty', 'this', 'those', 'though', 'thought', 'thousand', 'thread', 'threat',
  'three', 'throat', 'through', 'throw', 'thumb', 'thunder', 'ticket', 'tidy', 'tie', 'tiger', 'tight', 'till',
  'time', 'tin', 'tiny', 'tip', 'tire', 'tired', 'title', 'to', 'tobacco', 'today', 'toe', 'together', 'toilet',
  'tomato', 'tomorrow', 'ton', 'tongue', 'tonight', 'too', 'tool', 'tooth', 'top', 'total', 'touch', 'tough',
  'tour', 'toward', 'towards', 'towel', 'tower', 'town', 'toy', 'track', 'trade', 'traffic', 'train', 'trap',
  'travel', 'tray', 'treasure', 'treat', 'tree', 'tremble', 'tribe', 'trick', 'trip', 'trouble', 'trousers',
  'truck', 'true', 'trunk', 'trust', 'truth', 'try', 'tube', 'tune', 'tunnel', 'turn', 'twelve', 'twenty', 'twice',
  'twin', 'two', 'type', 'umbrella', 'uncle', 'under', 'understand', 'unit', 'unite', 'universe', 'university',
  'unless', 'until', 'up', 'upon', 'upper', 'upset', 'upstairs', 'use', 'useful', 'usual', 'usually', 'vacation',
  'valley', 'valuable', 'value', 'van', 'variety', 'various', 'vase', 'vegetable', 'vehicle', 'verb', 'very',
  'victory', 'video', 'view', 'village', 'violin', 'visit', 'visitor', 'voice', 'vote', 'voyage', 'wage', 'waist',
  'wait', 'waiter', 'wake', 'walk', 'wall', 'wander', 'want', 'war', 'warm', 'warn', 'wash', 'waste', 'watch',
  'water', 'wave', 'way', 'we', 'weak', 'wealth', 'weapon', 'wear', 'weather', 'wedding', 'week', 'weekend',
  'weigh', 'weight', 'welcome', 'well', 'west', 'wet', 'what', 'whatever', 'wheat', 'wheel', 'when', 'whenever',
  'where', 'wherever', 'whether', 'which', 'while', 'whip', 'whisper', 'whistle', 'white', 'who', 'whole', 'whom',
  'whose', 'why', 'wide', 'widow', 'wife', 'wild', 'will', 'win', 'wind', 'window', 'wine', 'wing', 'winter',
  'wipe', 'wire', 'wise', 'wish', 'with', 'within', 'without', 'woman', 'wonder', 'wonderful', 'wood', 'wooden',
  'wool', 'word', 'work', 'worker', 'world', 'worm', 'worry', 'worse', 'worst', 'worth', 'would', 'wound', 'wrap',
  'wreck', 'wrist', 'write', 'writer', 'wrong', 'yard', 'year', 'yellow', 'yes', 'yesterday', 'yet', 'you',
  'young', 'your', 'yours', 'yourself', 'youth', 'zero', 'zoo'
]);

const cefrSanityRecords = [];
for (const r of currentDb) {
  const w = String(r.word || '').trim().toLowerCase();
  const lvl = String(r.level || '').trim().toUpperCase();
  if (BASIC_A1_A2_WORDS.has(w) && (lvl === 'B2' || lvl === 'C1' || lvl === 'C2' || lvl.includes('IELTS'))) {
    cefrSanityRecords.push({
      id: r.id,
      word: r.word,
      pos: r.pos,
      level: r.level,
      topic: r.topic,
      meaning: r.meaning
    });
  }
}

// ============================================================================
// 3e. POS_MEANING MISMATCH & ARCHAIC/RARE MEANING FIRST
// ============================================================================
const posMeaningRecords = [];
const ARCHAIC_OR_RARE_FIRST_RX = /(\(từ cổ|\(nghĩa cổ|\(thơ ca|\(sử học|\(kỹ thuật\)|quả táo dại|đoạn thơ|\(cũng\)\s*fytte|xe ngựa bốn bánh|sự đổi chác, sự trao đổi hàng hóa|chim bạch yến|bài hát mừng.*Nô-en)/i;

for (const r of currentDb) {
  const nghiaPos = detectNghiaPos(r);
  const m = String(r.meaning || '').trim();
  const reasons = nghiaPos.mismatch ? [nghiaPos.reason || 'NGHIA_POS_MISMATCH'] : [];

  if (ARCHAIC_OR_RARE_FIRST_RX.test(m)) {
    reasons.push('ARCHAIC_OR_RARE_SENSE_FIRST');
  }
  if (/^\+?\s*[a-z]+\)/i.test(m)) {
    reasons.push('MALFORMED_DICTIONARY_PREFIX_PAREN');
  }

  if (reasons.length > 0) {
    posMeaningRecords.push({
      id: r.id,
      word: r.word,
      pos: r.pos,
      level: r.level,
      topic: r.topic,
      meaning: r.meaning,
      reasons
    });
  }
}

// ============================================================================
// 3f. TOPIC_SANITY DETECTOR
// ============================================================================
// Concrete food/fruit, animals/insects, household items, vehicles, clothes assigned to mismatched abstract/academic topics
const CONCRETE_MEANING_TOPIC_RULES = [
  {
    name: 'FOOD_FRUIT_DISH_IN_WRONG_TOPIC',
    meaningRx: /^(quả dứa|trái thơm|nước dùng|khăn ăn|bánh|kẹo|món ăn|thịt|cá|rau|củ|quả táo|quả lê|quả cam|quả chuối|rượu|bia|trà|cà phê|sữa|bơ|phô mai|muối|đường|bột mì|nồi|chảo|bát|đĩa|thìa|nĩa|dao)\b/i,
    badTopics: new Set(['Education', 'Technology', 'Economy', 'Society & Urban', 'Government', 'Science', 'Work'])
  },
  {
    name: 'VEHICLE_TRANSPORT_IN_SOCIETY_OR_EDU',
    wordRx: /^(truck|lorry|bus|taxi|cab|bicycle|bike|boat|ship|ferry|van|tractor|train|coach|cart|wagon|carriage)$/i,
    badTopics: new Set(['Education', 'Society & Urban', 'Culture', 'Health', 'Science'])
  },
  {
    name: 'HOUSEHOLD_OBJECT_IN_ACADEMIC_TOPIC',
    wordRx: /^(pineapple|napkin|towel|vase|rag|rope|scissors|doll|comb|broom|bucket|pillow|blanket|curtain|carpet|rug|soap|kettle|pan|pot|fork|spoon|hallway)$/i,
    badTopics: new Set(['Education', 'Environment', 'Health', 'Work', 'Economy', 'Society', 'Culture', 'Society & Urban', 'Technology'])
  },
  {
    name: 'ANIMAL_PLANT_IN_NON_ENV_TOPIC',
    meaningRx: /^(con chó|con mèo|con chim|chim |loài chim|con cá|loài cá|cây |hoa |con ngựa|con bò|con cừu|con lợn|con gà|con vịt|con ong|con kiến|con nhện|con rắn|con ếch|con khỉ|con hổ|con sư tử|con voi|con gấu|con thỏ|con chuột|con ốc sên)/i,
    badTopics: new Set(['Education', 'Economy', 'Technology', 'Work', 'Society & Urban', 'Society', 'Culture', 'Health'])
  }
];

const topicSanityRecords = [];
for (const r of currentDb) {
  const w = String(r.word || '').trim();
  const m = String(r.meaning || '').trim();
  const t = String(r.topic || '').trim();
  const reasons = [];

  for (const rule of CONCRETE_MEANING_TOPIC_RULES) {
    const matchW = rule.wordRx ? rule.wordRx.test(w) : false;
    const matchM = rule.meaningRx ? rule.meaningRx.test(m) : false;
    if ((matchW || matchM) && rule.badTopics.has(t)) {
      reasons.push(`${rule.name} (word="${w}", topic="${t}")`);
    }
  }

  if (reasons.length > 0) {
    topicSanityRecords.push({
      id: r.id,
      word: r.word,
      pos: r.pos,
      level: r.level,
      topic: r.topic,
      meaning: r.meaning,
      reasons
    });
  }
}

// ============================================================================
// 4. TRACE "MỐC PHASE 3 -> HIỆN TẠI + NGUỒN" FOR truck, pineapple, regret, overcome
// ============================================================================
const TARGET_TRACE_WORDS = ['truck', 'pineapple', 'regret', 'overcome'];
function findWord(list, w) {
  return list.find((x) => String(x.word || '').trim().toLowerCase() === w) || null;
}

const wordTraces = {};
for (const w of TARGET_TRACE_WORDS) {
  wordTraces[w] = {
    preSanitize_3650: findWord(preSanitizeDb, w),
    postPhase3_4984: findWord(postPhase3Db, w),
    phase6Rejected_5000: findWord(phase6Db, w),
    preR4_4984: findWord(preR4Db, w),
    preSyncExternal_5000: findWord(preSyncExtDb, w),
    current_5213: findWord(currentDb, w)
  };
}

// ============================================================================
// WRITE REPORT TO reports/diagnosis/
// ============================================================================
fs.mkdirSync(path.join(ROOT, 'reports/diagnosis'), { recursive: true });

const summaryJson = {
  generatedAt: new Date().toISOString(),
  totalRecords: currentDb.length,
  item1_detailedNote: {
    totalTemplateNoteWords,
    totalUniqueSpecificNotes: uniqueSpecificNotes.length,
    nonMxhSpecificNotesCount: nonMxhSpecificNotes.length,
    mxhSpecificNotesCount: mxhSpecificNotes.length,
    emptyNoteCount,
    top10Frames: templateNoteClusters.slice(0, 10),
    sample20SpecificNotes: nonMxhSpecificNotes.slice(0, 20)
  },
  item3_detectors: {
    a_COLLOCATION_FRAME: {
      totalMatchedRecords: collocationFrameRecords.length,
      top30ExactFrames: top30ExactCollFrames,
      top30StructuralFrames: top30StructCollFrames,
      samples30: collocationFrameRecords.slice(0, 30)
    },
    b_EXAMPLE_SKELETON: {
      totalCombinatoricRecords: combinatoricExampleRecords.length,
      top30ExactSkeletons: top30ExactExSkeletons,
      top30PredicateSkeletons: top30PredicateExSkeletons,
      samples30: combinatoricExampleRecords.slice(0, 30)
    },
    c_IPA_FAKE: {
      totalCount: ipaFakeRecords.length,
      samples30: ipaFakeRecords.slice(0, 30)
    },
    d_CEFR_SANITY: {
      totalCount: cefrSanityRecords.length,
      samples30: cefrSanityRecords.slice(0, 30)
    },
    e_POS_MEANING: {
      totalCount: posMeaningRecords.length,
      samples30: posMeaningRecords.slice(0, 30)
    },
    f_TOPIC_SANITY: {
      totalCount: topicSanityRecords.length,
      samples30: topicSanityRecords.slice(0, 30)
    }
  },
  item4_wordTraces: wordTraces
};

fs.writeFileSync(
  path.join(ROOT, 'reports/diagnosis/audit-extra-data.json'),
  JSON.stringify(summaryJson, null, 2) + '\n'
);

// Build Markdown Report
let md = `# BÁO CÁO CHẨN ĐOÁN BỔ SUNG TOÀN DIỆN (5.213 BẢN GHI — READ-ONLY)

## MỤC 1: PHÁT HIỆN TEMPLATE "GHI NHỚ NHANH" (\`detailedNote\`)
- **Tổng số bản ghi toàn DB**: \`${currentDb.length}\`
- **Số từ dính khung \`TEMPLATE_NOTE\` (xuất hiện ở $\\ge 3$ từ sau khi thay \`{W}\`, \`{T}\`, \`{LVL}\`)**: **\`${totalTemplateNoteWords}\` từ**
- **Số từ có \`detailedNote\` riêng (không lặp khung $\\ge 3$ lần)**: **\`${uniqueSpecificNotes.length}\` từ** (trong đó: **\`${nonMxhSpecificNotes.length}\` từ** ghi chú học thuật/ngữ pháp riêng biệt và **\`${mxhSpecificNotes.length}\` từ** thuộc bộ Modern Lexicon có nhãn \`[Ngữ cảnh MXH: IG/TikTok/Threads]\` với giải thích riêng cho từng từ).

### Top 10 Khung \`TEMPLATE_NOTE\` và Nguồn Sinh:
| # | Khung Template (\`{W}\`, \`{T}\`, \`{LVL}\`) | Số từ | Script / Bước sinh ra |
| :---: | :--- | :---: | :--- |
`;

templateNoteClusters.slice(0, 10).forEach((c, idx) => {
  md += `| ${idx + 1} | \`${c.skeleton}\` | **${c.count}** | ${c.originScript} |\n`;
});

md += `
### 20 Mẫu \`detailedNote\` có nội dung riêng biệt của từ (\`non-template\`):
`;
nonMxhSpecificNotes.slice(0, 20).forEach((n, idx) => {
  md += `${idx + 1}. **${n.word}** (\`id: ${n.id}\`, \`${n.pos}\`, \`${n.level}\`): \`${n.detailedNote}\`\n`;
});

md += `
---

## MỤC 2: ĐỀ XUẤT XỬ LÝ \`TEMPLATE_NOTE\` (CHƯA THỰC THI — CHỜ LỆNH)
1. **Cách ly (\`Quarantine\`)**: Đưa toàn bộ **\`${totalTemplateNoteWords}\`** trường \`detailedNote\` thuộc diện \`TEMPLATE_NOTE\` vào \`data/_quarantine/detailed_notes_quarantine.jsonl\` với \`reason_code: "TEMPLATE_NOTE"\` (kèm \`id\`, \`word\`, \`original_note\`, \`skeleton\`).
2. **Làm sạch trường dữ liệu**: Đặt \`detailedNote: ""\` trên \`${totalTemplateNoteWords}\` bản ghi đó trong \`src/data/vocabDatabase.json\` (chỉ giữ lại các ghi chú có nội dung riêng thực sự của từ). không tự sinh note mới.
3. **Cơ chế ẩn tự động trên UI**: Trên \`FlashcardsMode.tsx\`, \`VocabDirectory.tsx\` và \`ChallengeVocabularyTab.tsx\`, khối **"Ghi nhớ nhanh"** đã có sẵn điều kiện \`{Boolean(noteText) && (...)}\` nên sẽ tự động ẩn hoàn toàn cả container khi \`detailedNote\` rỗng mà không cần sửa đổi bất kỳ \`className\` hay CSS nào.

---

## MỤC 3: KẾT QUẢ 6 DETECTOR BỔ SUNG TRÊN 5.213 BẢN GHI

### 3a. \`COLLOCATION_FRAME\` (Khuôn \`<adj/adv> + {W} + <prep> + <context>\` hoặc dài $\\ge 5$ từ)
- **Tổng số từ bị gắn cờ**: **\`${collocationFrameRecords.length}\` từ**
- **Nguyên nhân**: Sinh từ ma trận tổ hợp \`SAFE_NOUN_MODIFIERS (50) x SAFE_CONTEXT_PHRASES (50)\` trong \`scripts/sync-external-vocab.mjs\` (khi thay riêng \`{W}\` thì mỗi cụm đầy đủ chỉ lặp 1–2 lần để lách ngưỡng \`clusterSize < 5\`, nhưng khi gom theo cụm giới từ đuôi \`{MOD} {W} in/within/across/during ...\` thì lặp ~32–115 lần mỗi đuôi).

#### Top 30 Khung Collocation (gom theo cấu trúc \`{MOD} {W} <cụm giới từ bối cảnh>\` & chính xác \`{W}\`):
| # | Khung Collocation | Số lần xuất hiện | Mẫu ví dụ |
| :---: | :--- | :---: | :--- |
`;

top30StructCollFrames.slice(0, 30).forEach((f, idx) => {
  md += `| ${idx + 1} | \`${f.frame}\` | **${f.count}** | ${f.samples.map((s) => `\`${s.raw}\``).join('; ')} |\n`;
});

md += `
#### 30 Mẫu Bản Ghi dính \`COLLOCATION_FRAME\`:
`;
collocationFrameRecords.slice(0, 30).forEach((r, idx) => {
  md += `${idx + 1}. **${r.word}** (\`${r.id}\`, \`${r.pos}\`): ${r.matchedCollocations.map((c) => `\`${c}\``).join(', ')}\n`;
});

md += `
### 3b. \`EXAMPLE_SKELETON\` (Khung câu ví dụ sau khi thay \`{W}\`)
- **Tổng số từ dùng câu ví dụ tổ hợp ma trận (\`ACADEMIC_SUBJECTS x ACADEMIC_CLAUSES\`)**: **\`${combinatoricExampleRecords.length}\` từ**
- **Nguyên nhân**: Ma trận \`80 chủ ngữ x 80 mệnh đề vị ngữ\` trong \`scripts/sync-external-vocab.mjs\` tạo ra câu có \`exactSkeleton\` xuất hiện 1 lần, nhưng có **80 khung vị ngữ cố định** (mỗi khung vị ngữ lặp lại trên ~46–47 từ).

#### Top 30 Khung Vị Ngữ Câu Ví Dụ (\`{SUBJECT} + <predicate> + {W} + <tail>\`):
| # | Khung Câu Ví Dụ | Số từ | Mẫu câu |
| :---: | :--- | :---: | :--- |
`;

top30PredicateExSkeletons.slice(0, 30).forEach((s, idx) => {
  md += `| ${idx + 1} | \`${s.skeleton}\` | **${s.count}** | \`${s.samples[0]?.exampleEn || ''}\` |\n`;
});

md += `
#### 30 Mẫu Bản Ghi dính \`EXAMPLE_SKELETON\`:
`;
combinatoricExampleRecords.slice(0, 30).forEach((r, idx) => {
  md += `${idx + 1}. **${r.word}** (\`${r.id}\`): \`${r.exampleEn}\` — *${r.exampleVi}*\n`;
});

md += `
### 3c. \`IPA_FAKE\` (IPA trùng chính tả headword, thiếu ký tự phiên âm hoặc chứa ký tự Latin phi-IPA \`c/q/x/y\`)
- **Tổng số từ bị gắn cờ**: **\`${ipaFakeRecords.length}\` từ**

#### 30 Mẫu Bản Ghi dính \`IPA_FAKE\`:
`;
ipaFakeRecords.slice(0, 30).forEach((r, idx) => {
  md += `${idx + 1}. **${r.word}** (\`${r.id}\`): IPA=\`${r.ipa}\` — Lý do: \`${r.reasons.join(', ')}\`\n`;
});

md += `
### 3d. \`CEFR_SANITY\` (Từ vựng cơ bản A1–A2 bị gán nhãn B2–C2)
- **Tổng số từ bị gắn cờ**: **\`${cefrSanityRecords.length}\` từ**

#### 30 Mẫu Bản Ghi dính \`CEFR_SANITY\`:
`;
cefrSanityRecords.slice(0, 30).forEach((r, idx) => {
  md += `${idx + 1}. **${r.word}** (\`${r.id}\`, POS=\`${r.pos}\`, Level=\`${r.level}\`, Topic=\`${r.topic}\`): \`${r.meaning}\`\n`;
});

md += `
### 3e. \`POS_MEANING\` Mismatch & Nghĩa cổ/hiếm đứng đầu
- **Tổng số từ bị gắn cờ**: **\`${posMeaningRecords.length}\` từ**

#### 30 Mẫu Bản Ghi dính \`POS_MEANING\`:
`;
posMeaningRecords.slice(0, 30).forEach((r, idx) => {
  md += `${idx + 1}. **${r.word}** (\`${r.id}\`, POS=\`${r.pos}\`): \`${r.meaning}\` — Lý do: \`${r.reasons.join(', ')}\`\n`;
});

md += `
### 3f. \`TOPIC_SANITY\` (Chủ đề không khớp với nghĩa thực tế của từ)
- **Tổng số từ bị gắn cờ**: **\`${topicSanityRecords.length}\` từ**

#### 30 Mẫu Bản Ghi dính \`TOPIC_SANITY\`:
`;
topicSanityRecords.slice(0, 30).forEach((r, idx) => {
  md += `${idx + 1}. **${r.word}** (\`${r.id}\`, POS=\`${r.pos}\`, Topic=\`${r.topic}\`): \`${r.meaning}\` — Lý do: \`${r.reasons.join(', ')}\`\n`;
});

md += `
---

## MỤC 4: TRUY VẾT "MỐC PHASE 3 → HIỆN TẠI + NGUỒN" CHO \`truck\`, \`pineapple\`, \`regret\`, \`overcome\`
`;

for (const w of TARGET_TRACE_WORDS) {
  const t = wordTraces[w];
  md += `\n### Từ: \`${w}\`\n`;
  md += `| Mốc dữ liệu | ID | POS | Level | Topic | Meaning | Detailed Note | Collocations | Example EN |\n`;
  md += `| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |\n`;
  for (const [stage, rec] of Object.entries(t)) {
    if (!rec) {
      md += `| **${stage}** | *(không có)* | - | - | - | - | - | - | - |\n`;
    } else {
      md += `| **${stage}** | \`${rec.id}\` | \`${rec.pos}\` | \`${rec.level}\` | \`${rec.topic || ''}\` | ${rec.meaning} | \`${rec.detailedNote || ''}\` | ${JSON.stringify(rec.collocations || [])} | ${rec.exampleEn || '*(trống)*'} |\n`;
    }
  }
}

md += `
---

## MỤC 5: XÁC NHẬN TRẠNG THÁI SUPABASE IMPORT
- **Xác nhận**: File \`_audit/08_SUPABASE_IMPORT/03_vocabulary.cleaned.json\` **CHƯA ĐƯỢC NHẬP** lên Supabase (chỉ mới được xuất cục bộ trên ổ đĩa trong bước trước).
- **Cam kết**: Tuyệt đối **KHÔNG** nhập file này lên Supabase.
`;

fs.writeFileSync(path.join(ROOT, 'reports/diagnosis/audit-extra-report.md'), md);
console.log('=== AUDIT-EXTRA COMPLETED (READ-ONLY) ===');
console.log('1. TEMPLATE_NOTE words:', totalTemplateNoteWords, '| Specific notes:', uniqueSpecificNotes.length, '(non-MXH:', nonMxhSpecificNotes.length, ', MXH:', mxhSpecificNotes.length, ')');
console.log('3a. COLLOCATION_FRAME matched records:', collocationFrameRecords.length);
console.log('3b. EXAMPLE_SKELETON combinatoric records:', combinatoricExampleRecords.length);
console.log('3c. IPA_FAKE records:', ipaFakeRecords.length);
console.log('3d. CEFR_SANITY records:', cefrSanityRecords.length);
console.log('3e. POS_MEANING records:', posMeaningRecords.length);
console.log('3f. TOPIC_SANITY records:', topicSanityRecords.length);
