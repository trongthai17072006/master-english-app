import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const isAfter = process.argv.includes('--after');
const outFileName = isAfter ? 'display-after.jsonl' : 'display-before.jsonl';
const outPath = path.join(ROOT_DIR, 'reports', outFileName);

async function main() {
  // If capturing "before" and backup/2026-11-09T20-08-30-338Z exists, import from the Phase 0 baseline modules
  // if --use-baseline is passed, or from src/data/ directly.
  const useBaseline = !isAfter && process.argv.includes('--use-baseline');

  let vocabMod;
  let enrichMod;

  if (useBaseline) {
    vocabMod = await import('../backup/2026-11-09T20-08-30-338Z/src/data/vocabularyData.ts');
    enrichMod = await import('../backup/2026-11-09T20-08-30-338Z/src/data/academicLexiconEnrichment.ts');
  } else {
    vocabMod = await import('../src/data/vocabularyData.ts');
    enrichMod = await import('../src/data/academicLexiconEnrichment.ts');
  }

  const { VOCAB_DATABASE } = vocabMod;
  const {
    getOxford30AsVocabItems,
    getTwoExamplesForWord,
    getSixCollocationsForWord,
    resolveEnrichedWordEntry,
  } = enrichMod;

  let pool = [];
  if (isAfter && typeof enrichMod.getMergedVocabularyPool === 'function') {
    pool = enrichMod.getMergedVocabularyPool(VOCAB_DATABASE, []);
  } else {
    // Baseline VocabDirectory L143 static pool construction (excluding customVocab)
    const oxfordItems = getOxford30AsVocabItems();
    const seen = new Set();
    for (const item of [...oxfordItems, ...VOCAB_DATABASE]) {
      const k = String(item.word || '').toLowerCase().trim();
      if (k && !seen.has(k)) {
        seen.add(k);
        pool.push(item);
      }
    }
  }

  fs.mkdirSync(path.join(ROOT_DIR, 'reports'), { recursive: true });
  const lines = [];

  for (const item of pool) {
    const twoEx = getTwoExamplesForWord(item);
    const sixColls = getSixCollocationsForWord(item);
    const enriched = resolveEnrichedWordEntry(item);

    // VocabDirectory L735 before vs after fallback
    const quickNote = isAfter
      ? item.detailedNote || enriched?.feynman_explanation || ''
      : item.detailedNote ||
        `Chỉ sắc thái học thuật trọng tâm: "${item.word}" (${String(item.meaning || '')
          .split(',')[0]
          .toLowerCase()}).`;

    const lexicalUpgrade = enriched?.upgrade_from
      ? `${enriched.upgrade_from} → ${item.word}`
      : '';

    const record = {
      id: item.id,
      word: item.word,
      pos: item.pos,
      level: item.level || 'B2',
      meaning: item.meaning,
      examples: [
        ...(twoEx.en1 || twoEx.vi1 ? [{ en: twoEx.en1, vi: twoEx.vi1 }] : []),
        ...(twoEx.en2 || twoEx.vi2 ? [{ en: twoEx.en2, vi: twoEx.vi2 }] : []),
      ],
      twoExRaw: twoEx,
      collocations: sixColls,
      quickNote,
      lexicalUpgrade,
      upgradeFromRaw: enriched?.upgrade_from || '',
      feynmanExplanation: enriched?.feynman_explanation || '',
    };

    lines.push(JSON.stringify(record));
  }

  fs.writeFileSync(outPath, lines.join('\n') + '\n', 'utf8');
  console.log(`[snapshot-display] Wrote ${lines.length} records to reports/${outFileName}`);
  console.log(`  VOCAB_DATABASE.length          : ${VOCAB_DATABASE.length}`);
  console.log(`  getOxford30AsVocabItems().length: ${getOxford30AsVocabItems().length}`);
  console.log(`  Deduplicated UI Static Pool    : ${pool.length} (reconciled vs 5,243)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
