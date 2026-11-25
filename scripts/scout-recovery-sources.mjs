import fs from 'fs';
import path from 'path';
import {
  cleanText,
  isBlank,
  norm,
  readExamplePairs,
  isFragmentSentence,
  TEMPLATE_SIGNATURES,
} from '../src/data/vocabSanitize.ts';

const EXAMPLE_TEMPLATE_REGEXES = TEMPLATE_SIGNATURES.filter(
  (s) => s.category === 'EXAMPLE_TEMPLATE'
).map((s) => s.regex);

const COLLOCATION_TEMPLATE_REGEXES = TEMPLATE_SIGNATURES.filter(
  (s) => s.category === 'COLLOCATION_TEMPLATE'
).map((s) => s.regex);

const NOTE_TEMPLATE_REGEXES = TEMPLATE_SIGNATURES.filter(
  (s) => s.category === 'NOTE_TEMPLATE'
).map((s) => s.regex);

// 1. Load Baseline vocabDatabase.json (4,984 records)
const curVocab = JSON.parse(fs.readFileSync('src/data/vocabDatabase.json', 'utf8'));

// 2. Load Pre-sanitization backup
const preBackupRaw = JSON.parse(
  fs.readFileSync('backups/pre_sanitization_backup_2026-11-08T15-28-59-174Z.json', 'utf8')
);
const preVocabDb = preBackupRaw.files['src/data/vocabDatabase.json'].content; // 3,650 records
const preSupabase = preBackupRaw.files['_audit/08_SUPABASE_IMPORT/03_vocabulary.json'].content; // 3,666 records

// 3. Load Current Supabase Import (5,000 records)
const curSupabase = JSON.parse(
  fs.readFileSync('_audit/08_SUPABASE_IMPORT/03_vocabulary.json', 'utf8')
);

// 4. Load Curated Overrides (376 records)
const curatedOverrides = fs.existsSync('scripts/curated_overrides_208.json')
  ? JSON.parse(fs.readFileSync('scripts/curated_overrides_208.json', 'utf8'))
  : {};

// 5. Load Modern Lexicon entries (1,334 records)
const modernEntries = fs.existsSync('scripts/modern_lexicon_modules/all_1334_entries.json')
  ? JSON.parse(fs.readFileSync('scripts/modern_lexicon_modules/all_1334_entries.json', 'utf8'))
  : [];

// Map lookups by word lower
const preVocabMap = new Map();
for (const item of preVocabDb) {
  if (item && item.word) preVocabMap.set(item.word.toLowerCase(), item);
}

const preSupabaseMap = new Map();
for (const item of preSupabase) {
  if (item && item.word) preSupabaseMap.set(item.word.toLowerCase(), item);
}

const curSupabaseMap = new Map();
for (const item of curSupabase) {
  if (item && item.word) curSupabaseMap.set(item.word.toLowerCase(), item);
}

const curatedMap = new Map();
for (const [k, v] of Object.entries(curatedOverrides)) {
  curatedMap.set(k.toLowerCase(), v);
}

const modernMap = new Map();
for (const item of modernEntries) {
  if (item && item.word) modernMap.set(item.word.toLowerCase(), item);
}

// Validator for I7
function isValidI7Example(pair, headword, collocations = []) {
  if (!pair || typeof pair !== 'object') return false;
  const rawEn = typeof pair.en === 'string' ? pair.en : (typeof pair.sentence_en === 'string' ? pair.sentence_en : (typeof pair.example_en === 'string' ? pair.example_en : ''));
  const rawVi = typeof pair.vi === 'string' ? pair.vi : (typeof pair.translation_vi === 'string' ? pair.translation_vi : (typeof pair.example_vi === 'string' ? pair.example_vi : ''));

  const en = cleanText(rawEn).replace(/^["'“”„‟«»‹›‘’↳\s]+/, '').replace(/["'“”„‟«»‹›‘’\s]+$/, '').trim();
  const vi = cleanText(rawVi).replace(/^["'“”„‟«»‹›‘’↳\s]+/, '').replace(/["'“”„‟«»‹›‘’\s]+$/, '').trim();

  if (isBlank(en) || isBlank(vi)) return false;

  // Complete sentence: capital start, punctuation end, >= 6 tokens
  if (!/^[“"']?[A-Z]/.test(en)) return false;
  if (!/[.!?][”"']?$/.test(en)) return false;
  const tokens = en.split(/\s+/).filter(Boolean);
  if (tokens.length < 6) return false;

  // No identical EN/VI
  if (norm(en) === norm(vi)) return false;

  // No templates
  if (EXAMPLE_TEMPLATE_REGEXES.some((rx) => rx.test(en) || rx.test(vi) || rx.test(rawEn) || rx.test(rawVi))) {
    return false;
  }

  // Not a fragment
  if (isFragmentSentence(en, collocations)) return false;

  // Contains headword or stem
  const cleanHead = cleanText(headword).toLowerCase();
  const primaryToken = cleanHead.split(/[\s-]+/).filter(Boolean)[0] || '';
  const stemLen = Math.min(primaryToken.length, 5);
  const stem = stemLen > 0 ? primaryToken.slice(0, stemLen) : '';
  if (stem && !en.toLowerCase().includes(stem)) {
    return false;
  }

  return true;
}

// Validator for clean collocation
function isValidCleanCollocation(col) {
  if (!col || typeof col !== 'string') return false;
  const cleaned = cleanText(col);
  if (isBlank(cleaned)) return false;
  if (COLLOCATION_TEMPLATE_REGEXES.some((rx) => rx.test(cleaned))) return false;
  // Must not be identical to generic patterns
  if (/^(essential|management|develop|carefully|plan to|continue to|features|become|approach|clearly|act|appear)\b/i.test(cleaned) && /\(/.test(cleaned)) {
    return false;
  }
  return true;
}

// Validator for clean note
function isValidCleanNote(note) {
  if (!note || typeof note !== 'string') return false;
  const cleaned = cleanText(note);
  if (isBlank(cleaned)) return false;
  if (NOTE_TEMPLATE_REGEXES.some((rx) => rx.test(cleaned))) return false;
  if (/^IELTS\s+[A-Za-z]+\s*-\s*/i.test(cleaned)) return false;
  if (/;\.\s*$/.test(cleaned)) return false;
  if (/^Chỉ sắc thái học thuật trọng tâm:/i.test(cleaned)) return false;
  return true;
}

console.log("Starting analysis across 4,984 baseline records...");

// Statistics counters per source
const stats = {
  totalBaseline: curVocab.length,
  // Source (a) Pre-sanitization backup (vocabDatabase.json 3,650 records)
  sourceA_backupVocab: {
    wordsMatched: 0,
    validI7Examples: 0,
    validCollocations: 0,
    validNotes: 0,
    betterMeanings: 0,
  },
  // Source (a2) Pre-sanitization backup (_audit/08_SUPABASE_IMPORT/03_vocabulary.json 3,666 records)
  sourceA_backupSupabase: {
    wordsMatched: 0,
    validI7Examples: 0,
    validCollocations: 0,
    validNotes: 0,
    betterMeanings: 0,
  },
  // Source (b) Current Supabase import (_audit/08_SUPABASE_IMPORT/03_vocabulary.json 5,000 records)
  sourceB_curSupabase: {
    wordsMatched: 0,
    validI7Examples: 0,
    validCollocations: 0,
    validNotes: 0,
    betterMeanings: 0,
  },
  // Supplementary Curated Overrides (376 records)
  curatedOverrides: {
    wordsMatched: 0,
    validI7Examples: 0,
    validCollocations: 0,
    validNotes: 0,
    betterMeanings: 0,
  },
  // Supplementary Modern Lexicon (1,334 records)
  modernLexicon: {
    wordsMatched: 0,
    validI7Examples: 0,
    validCollocations: 0,
    validNotes: 0,
    betterMeanings: 0,
  },
  // Overall unique words that can be restored
  unionRecoverable: {
    wordsWithRestorableExample: new Set(),
    wordsWithRestorableCollocations: new Set(),
    wordsWithRestorableNote: new Set(),
    wordsWithBetterMeaningFlag: new Set(),
  }
};

for (const item of curVocab) {
  const w = (item.word || '').toLowerCase();
  if (!w) continue;

  // Source A: backup vocabDatabase
  const prev = preVocabMap.get(w);
  if (prev) {
    stats.sourceA_backupVocab.wordsMatched++;
    const prevPairs = readExamplePairs(prev);
    const validPairs = prevPairs.filter((p) => isValidI7Example(p, item.word, prev.collocations || []));
    if (validPairs.length > 0) {
      stats.sourceA_backupVocab.validI7Examples++;
      stats.unionRecoverable.wordsWithRestorableExample.add(item.id);
    }
    const cleanColls = (prev.collocations || []).filter(isValidCleanCollocation);
    if (cleanColls.length > 0) {
      stats.sourceA_backupVocab.validCollocations++;
      stats.unionRecoverable.wordsWithRestorableCollocations.add(item.id);
    }
    if (isValidCleanNote(prev.detailedNote)) {
      stats.sourceA_backupVocab.validNotes++;
      stats.unionRecoverable.wordsWithRestorableNote.add(item.id);
    }
    // Check if meaning in backup is cleaner/different (e.g. not archaic or not idiom)
    if (prev.meaning && cleanText(prev.meaning) !== cleanText(item.meaning)) {
      stats.sourceA_backupVocab.betterMeanings++;
      stats.unionRecoverable.wordsWithBetterMeaningFlag.add(item.id);
    }
  }

  // Source B: curSupabase
  const curs = curSupabaseMap.get(w);
  if (curs) {
    stats.sourceB_curSupabase.wordsMatched++;
    const cursPairs = readExamplePairs({ exampleEn: curs.example_en, exampleVi: curs.example_vi });
    const validPairs = cursPairs.filter((p) => isValidI7Example(p, item.word, curs.collocations || []));
    if (validPairs.length > 0) {
      stats.sourceB_curSupabase.validI7Examples++;
      stats.unionRecoverable.wordsWithRestorableExample.add(item.id);
    }
    const cleanColls = (curs.collocations || []).filter(isValidCleanCollocation);
    if (cleanColls.length > 0) {
      stats.sourceB_curSupabase.validCollocations++;
      stats.unionRecoverable.wordsWithRestorableCollocations.add(item.id);
    }
    if (isValidCleanNote(curs.detailed_note)) {
      stats.sourceB_curSupabase.validNotes++;
      stats.unionRecoverable.wordsWithRestorableNote.add(item.id);
    }
    if (curs.meaning_vi && cleanText(curs.meaning_vi) !== cleanText(item.meaning)) {
      stats.sourceB_curSupabase.betterMeanings++;
      stats.unionRecoverable.wordsWithBetterMeaningFlag.add(item.id);
    }
  }

  // Curated Overrides
  const curItem = curatedMap.get(w);
  if (curItem) {
    stats.curatedOverrides.wordsMatched++;
    const curPairs = readExamplePairs(curItem);
    const validPairs = curPairs.filter((p) => isValidI7Example(p, item.word, curItem.collocations || []));
    if (validPairs.length > 0) {
      stats.curatedOverrides.validI7Examples++;
      stats.unionRecoverable.wordsWithRestorableExample.add(item.id);
    }
    const cleanColls = (curItem.collocations || []).filter(isValidCleanCollocation);
    if (cleanColls.length > 0) {
      stats.curatedOverrides.validCollocations++;
      stats.unionRecoverable.wordsWithRestorableCollocations.add(item.id);
    }
    if (isValidCleanNote(curItem.detailedNote)) {
      stats.curatedOverrides.validNotes++;
      stats.unionRecoverable.wordsWithRestorableNote.add(item.id);
    }
    if (curItem.meaning && cleanText(curItem.meaning) !== cleanText(item.meaning)) {
      stats.curatedOverrides.betterMeanings++;
      stats.unionRecoverable.wordsWithBetterMeaningFlag.add(item.id);
    }
  }

  // Modern Lexicon
  const modItem = modernMap.get(w);
  if (modItem) {
    stats.modernLexicon.wordsMatched++;
    const modPairs = readExamplePairs(modItem);
    const validPairs = modPairs.filter((p) => isValidI7Example(p, item.word, modItem.collocations || []));
    if (validPairs.length > 0) {
      stats.modernLexicon.validI7Examples++;
      stats.unionRecoverable.wordsWithRestorableExample.add(item.id);
    }
    const cleanColls = (modItem.collocations || []).filter(isValidCleanCollocation);
    if (cleanColls.length > 0) {
      stats.modernLexicon.validCollocations++;
      stats.unionRecoverable.wordsWithRestorableCollocations.add(item.id);
    }
    if (isValidCleanNote(modItem.detailedNote)) {
      stats.modernLexicon.validNotes++;
      stats.unionRecoverable.wordsWithRestorableNote.add(item.id);
    }
  }
}

console.log("Analysis results:");
console.log(JSON.stringify({
  sourceA_backupVocab: stats.sourceA_backupVocab,
  sourceB_curSupabase: stats.sourceB_curSupabase,
  curatedOverrides: stats.curatedOverrides,
  modernLexicon: stats.modernLexicon,
  unionRecoverableTotals: {
    wordsWithRestorableExample: stats.unionRecoverable.wordsWithRestorableExample.size,
    wordsWithRestorableCollocations: stats.unionRecoverable.wordsWithRestorableCollocations.size,
    wordsWithRestorableNote: stats.unionRecoverable.wordsWithRestorableNote.size,
    wordsWithBetterMeaningFlag: stats.unionRecoverable.wordsWithBetterMeaningFlag.size,
  }
}, null, 2));
