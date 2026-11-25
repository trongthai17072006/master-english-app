import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import readline from 'readline';
import {
  cleanText,
  isBlank,
  norm,
  sanitizeExamples,
  sanitizeCollocations,
  sanitizeNote,
  readExamplePairs
} from '../src/data/vocabSanitize.ts';
import { OXFORD_ACADEMIC_30_LEXICON } from '../src/data/academicLexiconEnrichment.ts';

const BASELINE_SHA256 = 'bf3d58aa4b504df4e203499ed1989361a8c492d78ef0be0ec87f4ac91b3ccee1';
const DB_PATH = 'src/data/vocabDatabase.json';

function computeSha256(filePath) {
  const buf = fs.readFileSync(filePath);
  return crypto.createHash('sha256').update(buf).digest('hex');
}

async function loadRejectionSets() {
  const collRej = new Set();
  if (fs.existsSync('reports/a2-collocation-rejections.jsonl')) {
    const rl = readline.createInterface({
      input: fs.createReadStream('reports/a2-collocation-rejections.jsonl'),
      crlfDelay: Infinity
    });
    for await (const line of rl) {
      if (!line.trim()) continue;
      const obj = JSON.parse(line);
      const w = (obj.word || '').toLowerCase().trim();
      const t = (obj.text || '').toLowerCase().trim();
      collRej.add(`${w}::${t}`);
    }
  }

  const exRej = new Set();
  if (fs.existsSync('reports/a2-example-rejections.jsonl')) {
    const rl = readline.createInterface({
      input: fs.createReadStream('reports/a2-example-rejections.jsonl'),
      crlfDelay: Infinity
    });
    for await (const line of rl) {
      if (!line.trim()) continue;
      const obj = JSON.parse(line);
      const w = (obj.word || '').toLowerCase().trim();
      const t = (obj.text || '').toLowerCase().trim();
      exRej.add(`${w}::${t}`);
    }
  }

  return { collRej, exRej };
}

const EXTRA_EX_TEMPLATE_REGEX =
  /^(researchers gathered comprehensive data on|the steady development of .* is crucial|experts recommend that governments .* policies|scholars actively .* theoretical models|the international conference presented several|the research revealed a .* correlation|the research paper demonstrates why experts|policymakers and educators|in modern academic discourse|understanding the nuances of|contemporary studies frequently highlight|a thorough grasp of .* enables)/i;

const UNTRANSLATED_VI_TOPIC_REGEX =
  /trong lĩnh vực\s+(technology|education|society|work|environment|culture|science|economy|health|law|media|politics|psychology)\b/i;

const EXTRA_COLL_TEMPLATE_REGEX =
  /^(significant\s+|role\s+of\s+|.*\s+significantly$|.*\s+effectively$|^develop\s+|^essential\s+|.*\s+management$|^promote\s+|^ability\s+to\s+|.*\s+carefully$|^plan\s+to\s+|^continue\s+to\s+|^highly\s+|.*\s+impact$|.*\s+factor$|^positive\s+|^cognitive\s+|^measure\s+|^standard\s+|^secure\s+|^new\s+|.*\s+features$|^become\s+|.*\s+approach$|^empirical\s+analysis\s+of\s+|^mitigate\s+the\s+risks\s+of\s+|^atomic\s+nucleus$)/i;

const CORRUPTED_PARSER_TOKEN_REGEX =
  /\b(shade s|throb bed|clunsy|tuble|sosmeone|anhd|thingking|hury|he stamp)\b/i;

function isCompleteSentenceI7(en, vi) {
  if (isBlank(en) || isBlank(vi)) return false;
  const sEn = cleanText(en);
  const sVi = cleanText(vi);
  if (sEn === '""' || sEn === '“”' || sVi === '""' || sVi === '“”') return false;
  if (EXTRA_EX_TEMPLATE_REGEX.test(sEn)) return false;
  if (UNTRANSLATED_VI_TOPIC_REGEX.test(sVi)) return false;
  if (/^\[(IELTS Writing Academic|Pearson ACL Collocation)\]/i.test(sVi)) return false;
  if (CORRUPTED_PARSER_TOKEN_REGEX.test(sEn)) return false;
  if (norm(sEn) === norm(sVi)) return false;

  const tokens = sEn.split(/\s+/).filter(Boolean);
  if (tokens.length < 6) return false;
  if (!/^[A-Z"“']/.test(sEn)) return false;
  if (!/[.!?]["”']?$/.test(sEn)) return false;

  // Reject pure infinitive or noun-phrase fragments lacking finite verbs
  if (
    /^(To\s+[a-z]+\b|The\s+[a-z]+\s+(of|from|between|in)\b|At\s+the\b|In\s+the\b|A\s+[a-z]+\s+of\b)/i.test(sEn) &&
    !/\b(is|are|was|were|has|have|had|will|would|can|could|should|may|might|must|do|does|did|makes|made|takes|took|gives|gave|comes|came|goes|went|gets|got|brings|brought|keeps|kept|leaves|left|puts|put|lets|sets|shows|showed|seems|seemed|helps|helped|begins|began|leads|led|stands|stood|loses|lost|pays|paid|meets|met|includes|included|continues|continued|learns|learned|changes|changed|watches|watched|follows|followed|stops|stopped|creates|created|speaks|spoke|reads|read|allows|allowed|adds|added|spends|spent|grows|grew|opens|opened|walks|walked|wins|won|offers|offered|remembers|remembered|loves|loved|considers|considered|appears|appeared|buys|bought|waits|waited|serves|served|dies|died|sends|sent|expects|expected|builds|built|stays|stayed|falls|fell|cuts|cut|reaches|reached|kills|killed|remains|remained|suggests|suggested|raises|raised|passes|passed|sells|sold|requires|required|reports|reported|decides|decided|pulls|pulled)\b/i.test(
      sEn
    )
  ) {
    return false;
  }

  return true;
}

function cleanCollocationsList(rawList, word, collRej) {
  if (!Array.isArray(rawList)) return [];
  const wLower = cleanText(word).toLowerCase();
  const baseSanitized = sanitizeCollocations(rawList, word);

  const filtered = [];
  for (const item of baseSanitized) {
    const fixedItem = item
      .replace(/\(hạt nhân nguyên t\)/gi, '(hạt nhân nguyên tử)')
      .replace(/\(mật độ phân t\)/gi, '(mật độ phân tử)');
    const enPart = fixedItem.replace(/\s*\([^)]*\)\s*$/, '').trim();
    const enLower = enPart.toLowerCase();

    if (collRej.has(`${wLower}::${enLower}`) || collRej.has(`${wLower}::${fixedItem.toLowerCase()}`)) {
      continue;
    }
    if (EXTRA_COLL_TEMPLATE_REGEX.test(enPart) || EXTRA_COLL_TEMPLATE_REGEX.test(fixedItem)) {
      continue;
    }
    if (CORRUPTED_PARSER_TOKEN_REGEX.test(fixedItem)) {
      continue;
    }
    // Check specific morphology mismatch from audit
    if (wLower === 'bidden' && /\bhe bids\b/i.test(fixedItem)) continue;
    if (wLower === 'took' && /\b(to take|a great take)\b/i.test(fixedItem)) continue;

    filtered.push(fixedItem);
  }

  // Deduplicate by English phrase, preferring the version with Vietnamese translation in parentheses
  const byEnKey = new Map();
  for (const c of filtered) {
    const enKey = norm(c.replace(/\s*\([^)]*\)\s*$/, '').trim());
    if (!enKey) continue;
    const existing = byEnKey.get(enKey);
    if (!existing) {
      byEnKey.set(enKey, c);
    } else if (!existing.includes('(') && c.includes('(')) {
      byEnKey.set(enKey, c);
    }
  }

  return Array.from(byEnKey.values());
}

async function main() {
  const args = process.argv.slice(2);
  const isApply = args.includes('--apply');
  const isDryRun = args.includes('--dry-run') || !isApply;

  const currentSha = computeSha256(DB_PATH);
  console.log(`[clean-vocab] Current SHA-256 of ${DB_PATH}: ${currentSha}`);

  const rawDb = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
  if (rawDb.length !== 4984) {
    throw new Error(`Expected 4984 records in ${DB_PATH}, found ${rawDb.length}`);
  }

  const { collRej, exRej } = await loadRejectionSets();

  // Load verified A1 sources
  const oxford30Map = new Map(
    OXFORD_ACADEMIC_30_LEXICON.map((entry) => [entry.word.toLowerCase().trim(), entry])
  );

  const modernAll = fs.existsSync('scripts/modern_lexicon_modules/all_1334_entries.json')
    ? JSON.parse(fs.readFileSync('scripts/modern_lexicon_modules/all_1334_entries.json', 'utf8'))
    : [];
  const modernTop60Map = new Map();
  for (const m of modernAll.slice(0, 60)) {
    if (m && m.word && !/^digital protocol \d+$/i.test(m.word)) {
      modernTop60Map.set(m.word.toLowerCase().trim(), m);
    }
  }

  const preBackupRaw = JSON.parse(
    fs.readFileSync('backups/pre_sanitization_backup_2026-11-08T15-28-59-174Z.json', 'utf8')
  );
  const preVocabDb = preBackupRaw.files['src/data/vocabDatabase.json'].content;
  const preMap = new Map(preVocabDb.map((x) => [x.word.toLowerCase().trim(), x]));

  const awlStatic = fs.existsSync('src/data/awlEnrichedStaticData.json')
    ? JSON.parse(fs.readFileSync('src/data/awlEnrichedStaticData.json', 'utf8'))
    : {};
  const awlMap = new Map(Object.entries(awlStatic).map(([k, v]) => [k.toLowerCase().trim(), v]));

  const beforeLines = [];
  const afterLines = [];

  let changedRecordsCount = 0;
  let meaningFixedCount = 0;
  let recoveredExamplesCount = 0;
  let emptiedExamplesCount = 0;
  let recoveredCollsCount = 0;
  let emptiedCollsCount = 0;

  const cleanedDb = rawDb.map((record, idx) => {
    const originalKeys = Object.keys(record);
    const wLower = cleanText(record.word).toLowerCase();

    beforeLines.push(
      JSON.stringify({
        index: idx,
        id: record.id,
        word: record.word,
        meaning: record.meaning,
        collocations: record.collocations || [],
        exampleEn: record.exampleEn || (record.examples?.[0]?.en ?? ''),
        exampleVi: record.exampleVi || (record.examples?.[0]?.vi ?? '')
      })
    );

    // 1. Meaning Whitelist Exceptions
    let newMeaning = record.meaning;
    if (wLower === 'marrow' && record.meaning === 'Bạn nối khố') {
      newMeaning = 'Tủy xương; phần cốt tủy, tinh túy, cốt lõi';
      meaningFixedCount++;
    } else if (wLower === 'gasoline') {
      newMeaning = 'Xăng, nhiên liệu tinh chế cho động cơ đốt trong';
      if (newMeaning !== record.meaning) meaningFixedCount++;
    } else if (typeof newMeaning === 'string' && (/phân t(?![a-zA-ZÀ-ỹ])/i.test(newMeaning) || /nguyên t(?![a-zA-ZÀ-ỹ])/i.test(newMeaning))) {
      const fixedM = newMeaning.replace(/phân t(?![a-zA-ZÀ-ỹ])/gi, 'phân tử').replace(/nguyên t(?![a-zA-ZÀ-ỹ])/gi, 'nguyên tử');
      if (fixedM !== newMeaning) {
        newMeaning = fixedM;
        meaningFixedCount++;
      }
    }

    // 2. Collocations Recovery & Cleaning (A1 Hierarchy: Oxford 30 > Modern Top 60 > Pre-Sanitization Backup > AWL Static)
    const oxf = oxford30Map.get(wLower);
    const mod = modernTop60Map.get(wLower);
    const pre = preMap.get(wLower);
    const awl = awlMap.get(wLower);

    let candidateColls = [];
    if (oxf && oxf.collocations?.length) {
      candidateColls.push(
        ...oxf.collocations.map((c) => (c.meaning_vi ? `${c.phrase} (${c.meaning_vi})` : c.phrase))
      );
    }
    if (mod && mod.collocations?.length) {
      candidateColls.push(
        ...mod.collocations.map((c) =>
          typeof c === 'string' ? c : c.meaning ? `${c.collocation} (${c.meaning})` : c.collocation
        )
      );
    }
    if (pre && pre.collocations?.length) {
      // Also preserve Vietnamese translation from current record if pre had the exact same English phrase
      const curColls = Array.isArray(record.collocations) ? record.collocations : [];
      for (const pc of pre.collocations) {
        const pcText = typeof pc === 'string' ? pc : pc.collocation || '';
        const matchingCur = curColls.find((cc) => {
          const ccText = typeof cc === 'string' ? cc : cc.collocation || '';
          const ccEn = ccText.replace(/\s*\([^)]*\)\s*$/, '').trim();
          return norm(ccEn) === norm(pcText);
        });
        candidateColls.push(matchingCur && typeof matchingCur === 'string' ? matchingCur : pcText);
      }
    }
    if (awl && awl.collocations?.length) {
      candidateColls.push(
        ...awl.collocations.map((c) => (c.meaning_vi ? `${c.phrase} (${c.meaning_vi})` : c.phrase))
      );
    }
    // For modern_lex_0001..0060 or records that already have verified non-template collocations in pre/mod/oxf
    if (record.id && /^modern_lex_00([0-5]\d|60)$/.test(record.id) && Array.isArray(record.collocations)) {
      candidateColls.push(
        ...record.collocations.map((c) =>
          typeof c === 'string' ? c : c.meaning ? `${c.collocation} (${c.meaning})` : c.collocation
        )
      );
    }

    const finalColls = cleanCollocationsList(candidateColls, record.word, collRej);
    if (finalColls.length > 0) {
      recoveredCollsCount++;
    } else {
      emptiedCollsCount++;
    }

    // 3. Examples Recovery & Cleaning (A1 Hierarchy: Oxford 30 > Modern Top 60 > Pre-Sanitization Backup > AWL Static)
    const rawCandidatePairs = [];
    if (oxf && oxf.examples?.length) {
      for (const ex of oxf.examples) {
        rawCandidatePairs.push({ en: ex.sentence_en, vi: ex.translation_vi });
      }
    }
    if (mod) {
      rawCandidatePairs.push(...readExamplePairs(mod));
    }
    if (pre) {
      rawCandidatePairs.push(...readExamplePairs(pre));
    }
    if (awl && awl.examples?.length) {
      for (const ex of awl.examples) {
        rawCandidatePairs.push({ en: ex.en, vi: ex.vi });
      }
    }
    if (record.id && /^modern_lex_00([0-5]\d|60)$/.test(record.id)) {
      rawCandidatePairs.push(...readExamplePairs(record));
    }

    const sanitizedPairs = sanitizeExamples(rawCandidatePairs, record.word, finalColls);
    const validPairs = [];
    const seenEnLower = new Set();

    for (const pair of sanitizedPairs) {
      const enLower = pair.en.trim().toLowerCase();
      if (exRej.has(`${wLower}::${enLower}`)) continue;
      if (!isCompleteSentenceI7(pair.en, pair.vi)) continue;
      if (seenEnLower.has(enLower)) continue;
      seenEnLower.add(enLower);
      validPairs.push({ en: pair.en.trim(), vi: pair.vi.trim() });
    }

    if (validPairs.length > 0) {
      recoveredExamplesCount++;
    } else {
      emptiedExamplesCount++;
    }

    const newExampleEn = validPairs[0]?.en || '';
    const newExampleVi = validPairs[0]?.vi || '';
    const newExamplesArr = validPairs.slice(0, 2);

    // 4. Detailed Note Sanitization
    const newDetailedNote =
      record.detailedNote !== undefined ? sanitizeNote(record.detailedNote) : undefined;

    // Reconstruct object with EXACT original key order
    const updatedRecord = {};
    for (const key of originalKeys) {
      if (key === 'meaning') {
        updatedRecord[key] = newMeaning;
      } else if (key === 'collocations') {
        updatedRecord[key] = finalColls;
      } else if (key === 'exampleEn') {
        updatedRecord[key] = newExampleEn;
      } else if (key === 'exampleVi') {
        updatedRecord[key] = newExampleVi;
      } else if (key === 'examples') {
        updatedRecord[key] = newExamplesArr;
      } else if (key === 'detailedNote') {
        updatedRecord[key] = newDetailedNote;
      } else {
        updatedRecord[key] = record[key];
      }
    }

    // Ensure exampleEn and exampleVi are consistent even if original record only had examples[] or vice-versa
    if (!originalKeys.includes('exampleEn') && newExampleEn) {
      updatedRecord.exampleEn = newExampleEn;
      updatedRecord.exampleVi = newExampleVi;
    }

    if (JSON.stringify(updatedRecord) !== JSON.stringify(record)) {
      changedRecordsCount++;
    }

    afterLines.push(
      JSON.stringify({
        index: idx,
        id: updatedRecord.id,
        word: updatedRecord.word,
        meaning: updatedRecord.meaning,
        collocations: updatedRecord.collocations || [],
        exampleEn: updatedRecord.exampleEn || (updatedRecord.examples?.[0]?.en ?? ''),
        exampleVi: updatedRecord.exampleVi || (updatedRecord.examples?.[0]?.vi ?? '')
      })
    );

    return updatedRecord;
  });

  // Verify 4 strict invariants
  if (cleanedDb.length !== 4984) {
    throw new Error(`Invariant violation: record count ${cleanedDb.length} !== 4984`);
  }
  for (let i = 0; i < 4984; i++) {
    if (cleanedDb[i].id !== rawDb[i].id) {
      throw new Error(`Invariant violation at index ${i}: id ${cleanedDb[i].id} !== ${rawDb[i].id}`);
    }
    if (cleanedDb[i].word !== rawDb[i].word) {
      throw new Error(`Invariant violation at index ${i}: word ${cleanedDb[i].word} !== ${rawDb[i].word}`);
    }
    if (cleanedDb[i].pos !== rawDb[i].pos) {
      throw new Error(`Invariant violation at index ${i}: pos changed`);
    }
  }

  fs.writeFileSync('reports/clean-vocab-before.jsonl', beforeLines.join('\n') + '\n', 'utf8');
  fs.writeFileSync('reports/clean-vocab-after.jsonl', afterLines.join('\n') + '\n', 'utf8');

  const summary = {
    mode: isApply ? 'APPLY' : 'DRY_RUN',
    totalRecords: cleanedDb.length,
    changedRecordsCount,
    meaningFixedCount,
    recoveredExamplesCount,
    emptiedExamplesCount,
    recoveredCollsCount,
    emptiedCollsCount,
    invariantsVerified: {
      totalRecords4984: true,
      idsIdentical: true,
      headwordsIdentical: true,
      posIdentical: true,
      indexOrderPreserved: true
    },
    baselineSha256: currentSha
  };

  if (isApply) {
    fs.mkdirSync('backup', { recursive: true });
    const backupFile = 'backup/pre-apply-vocabDatabase-4984.json';
    if (!fs.existsSync(backupFile)) {
      fs.copyFileSync(DB_PATH, backupFile);
      console.log(`[clean-vocab] Backed up ${DB_PATH} -> ${backupFile}`);
    }
    fs.writeFileSync(DB_PATH, JSON.stringify(cleanedDb, null, 2) + '\n', 'utf8');
    summary.postApplySha256 = computeSha256(DB_PATH);
    console.log(`[clean-vocab] APPLIED changes to ${DB_PATH}. New SHA-256: ${summary.postApplySha256}`);
  } else {
    console.log(`[clean-vocab] DRY-RUN completed. ${DB_PATH} was NOT modified.`);
  }

  fs.writeFileSync('reports/clean-vocab-summary.json', JSON.stringify(summary, null, 2) + '\n', 'utf8');
  console.log(JSON.stringify(summary, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
